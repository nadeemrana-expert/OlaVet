# Data model

The database is PostgreSQL. The schema is defined only by EF Core: the entity classes in
`OlaVet.Domain`, the configurations in `OlaVet.Infrastructure/Data/Configurations`, and one
migration history in `OlaVet.Infrastructure/Data/Migrations`. No hand-written SQL scripts exist.

The original designs are in [design/](design/README.md). This page records how their gaps and
contradictions were resolved, and why.

## Entity overview

```mermaid
erDiagram
    PET_OWNER ||--o{ PET : owns
    PET_OWNER ||--o{ WALLET_TRANSACTION : "wallet ledger"
    PET ||--o{ MEDICAL_RECORD : has
    VET |o--o{ MEDICAL_RECORD : writes
    MEDICAL_RECORD |o--o| STORED_FILE : "attachment"
    LAB_APPOINTMENT_TEST |o--o| STORED_FILE : "report file"
    STORED_FILE ||--|| STORED_FILE_CONTENT : "bytes"

    VET ||--o{ VET_AVAILABILITY : "works on"
    VET ||--o{ SERVICE : offers
    VET ||--o{ EDUCATION_QUALIFICATION : holds
    PET ||--o{ VET_APPOINTMENT : attends
    VET ||--o{ VET_APPOINTMENT : "is booked for"
    VET_APPOINTMENT ||--o| VET_PAYMENT : "paid by"
    VET_APPOINTMENT ||--o| VET_REVIEW : "reviewed by"

    LAB ||--o{ LAB_APPOINTMENT : "is booked for"
    PET ||--o{ LAB_APPOINTMENT : attends
    LAB_APPOINTMENT ||--|{ LAB_APPOINTMENT_TEST : includes
    LAB_TEST ||--o{ LAB_APPOINTMENT_TEST : "catalogue entry"
    LAB_APPOINTMENT ||--o| LAB_PAYMENT : "paid by"
    LAB_APPOINTMENT ||--o| LAB_REVIEW : "reviewed by"

    STORE ||--o{ INVENTORY : stocks
    MEDICINE ||--o{ INVENTORY : "stocked as"
    MEDICINE_TYPE ||--o{ MEDICINE : classifies
    PET_OWNER ||--o{ MEDICINE_ORDER : places
    STORE ||--o{ MEDICINE_ORDER : fulfils
    MEDICINE_ORDER ||--|{ MEDICINE_ORDER_DETAIL : contains
    MEDICINE ||--o{ MEDICINE_ORDER_DETAIL : "ordered as"
    MEDICINE_ORDER ||--o| STORE_PAYMENT : "paid by"
    MEDICINE_ORDER ||--o| STORE_REVIEW : "reviewed by"

    USER }o--o| PET_OWNER : "is (owner)"
    USER }o--o| VET : "is (vet)"
    USER }o--o| LAB : "works at"
    USER }o--o| STORE : manages
    USER ||--o{ USER_ROLE : has
    ROLE ||--o{ USER_ROLE : "assigned via"
    ROLE ||--o{ ROLE_PERMISSION : grants
    PERMISSION ||--o{ ROLE_PERMISSION : "granted via"
    USER ||--o{ REFRESH_TOKEN : holds
```

Each payment and review belongs to exactly one appointment or order. That's why those
relationships are one-to-zero-or-one.

## Decisions

### 1. Statuses and fixed types are enums, not lookup tables

**Gap:** the docs model statuses and types as lookup tables. The previous schema put appointment,
order and payment statuses together in one shared `StatusType` table, distinguished by an
`AppliesTo` column.

**Problem:** the code had to refer to rows by magic ids. Those ids disagreed: one controller created
orders with status `7`, a service used `1`, and repositories compared strings like `"Scheduled"`.
The table also had a unique index on `StatusName` alone, so two different areas couldn't both have
a "Pending" status.

**Decision:** a value that drives behaviour in code, and only changes when the code changes, is a
C# enum:

- `AppointmentStatus`
- `AppointmentType` (Clinic / Video)
- `OrderStatus`
- `MedicalRecordType`
- `PaymentMethod`
- `WalletTransactionType`

Enums are stored **as text** (`'Pending'`, not `0`). That keeps the data readable in SQL, and
reordering enum members can never silently change the meaning of existing rows. The API also sends
and accepts the names.

Data that users or admins may extend without a code change stays a table: `MedicineType`.

### 2. Status lifecycles are an explicit state machine

**Gap:** the docs list only scheduled, completed and canceled, but the sketches say a vet *accepts*
an appointment.

**Decision:**

```
Appointment (vet and lab)          Order
Pending ──► Confirmed ──► Completed       Pending ──► Confirmed ──► Dispatched ──► Delivered
   │            ├──► NoShow                  └────────────┴──► Cancelled
   │            └──► Cancelled
   ├──► Rejected
   └──► Cancelled
```

The allowed transitions live in one place, `OlaVet.Domain/Enums/StatusTransitions.cs`, and are
unit-tested. Services reject any other change with 409: for example, you can't complete a Pending
appointment, or cancel a dispatched order.

Who may make each change (`PATCH /api/appointments/{vet|lab}/{id}/status`, `PATCH /api/orders/{id}/status`):

| Change | Who |
|---|---|
| Confirm, reject, complete, no-show | The appointment's vet, a technician of its lab, or an admin. Complete and no-show only once the appointment has started. |
| Cancel an appointment | The provider or an admin at any time; the pet's owner until it starts. |
| Confirm, dispatch, deliver an order | The order's store manager or an admin. |
| Cancel an order | The store or an admin while it's pending or confirmed; the owner while it's pending. |

Repeating the current status is accepted and changes nothing, so a retried request is harmless.

### 3. A vet can't be double-booked

A **partial unique index** on `(vet_id, appointment_date_time)` covers only rows whose status is
Pending or Confirmed. The database itself refuses a second active booking for the same slot.
Cancelled or rejected appointments free the slot again.

### 4. Lab appointments contain many tests, each with a result

**Gap:** the ERD has a single `TestId` on `LabAppointment` and nowhere to store results. The docx
asks for "a table containing all tests included in this appointment, [with] results".

**Decision:** `lab_appointment_tests` is the line-item table. Each row holds:

- `lab_test_id`
- the `fee` charged
- `test_result` and `result_date`
- `result_file_id`, an optional report file (see section 14)

A unique index stops the same test from being booked twice in one appointment. `LabTest` stays a
global catalogue priced by `test_fee`, and each lab applies its own `discount` percentage, as the
docs describe (`GET /api/labs/{id}/tests` shows a lab's prices).

The lab's technicians record each result (`PUT /api/appointments/lab/{id}/tests/{testId}/result`)
once the appointment is confirmed and has taken place. They can also upload a report file for a
test (`PUT .../tests/{testId}/result-file`) under the same rules. A lab appointment can only be
**completed** when every test has a result, either as text or as a file. After that, results can
still be corrected.

### 5. Prices are snapshotted on transactions

Order lines store `unit_price`, and lab appointment tests store `fee`. Both are copied at booking
time rather than looked up later, so a later price change never alters what someone was charged.
Derived amounts such as an order line's subtotal are computed in C# and not stored.

Prices can also change while someone fills in a booking or an order. The app sends the total it showed as
`expectedTotal`, and the API answers 409 when it differs, so nobody pays more than they agreed to.

### 5a. One review per completed appointment or delivered order

A review belongs to the appointment or order it rates, and the unique index on that id means one
review each. Only the pet owner writes it, and only once the appointment is completed or the order
delivered. The owner can edit or delete it, and an admin can delete it (moderation). Ratings are
1 to 5, checked by the API and by a database check constraint.

### 6. Orders belong to a store

**Gap:** in the ERD, `MedicineOrder` has no `StoreId`. The store is reachable only through the
payment or the review.

**Decision:** `medicine_orders.store_id` is required. An order is placed with one store.

### 7. The wallet is a ledger

**Gap:** `PetOwner.Wallet` existed as a bare number, with no history.

**Decision:** `wallet_transactions` is an append-only ledger. Each row records:

- the type: TopUp, Payment or Refund
- a signed amount
- the balance after the change
- a reference

`pet_owners.wallet` is the cached running total. It is always updated in the same `SaveChanges` as
its ledger row. Check constraints keep balances non-negative. The only code that changes it is
`PetOwner.Pay`, `PetOwner.Refund` and `PetOwner.TopUp`, which write the ledger row themselves.

**When money moves:** the owner pays from the wallet when they **book** an appointment or **place**
an order. Charging at that moment means the owner sees "insufficient balance" when they act, and the
provider never has to chase a payment.

- **Rejected or cancelled:** the payment is refunded to the wallet. The payment row stays, marked
  with `refunded_at`, and no longer counts as revenue.
- **No-show:** the payment is kept.
- **Orders:** stock is reserved when the order is placed and returned when it's cancelled. A paid
  order can therefore always be fulfilled.

Bookings and orders from before payments existed have no payment row. Cancelling them refunds
nothing and returns no stock, because none was taken.

**Who sees a balance:** the owner (on their own profile and wallet history) and admins. Vets may list
and search owners to look up contact details, but `wallet` is null in those results unless the caller
is an admin.

### 8. Optimistic concurrency where money and stock change

Two requests that both spend the last of a wallet balance, or take the last unit of stock, must not
both succeed. These tables use PostgreSQL's built-in `xmin` row version as a concurrency token:

- `pet_owners`
- `inventories`
- `vet_appointments`
- `lab_appointments`
- `medicine_orders`

EF Core raises `DbUpdateConcurrencyException` instead of silently overwriting the other change.

### 9. Dates and times use the right types

| Kind of value | C# type | PostgreSQL type | Examples |
|---|---|---|---|
| An instant | `DateTime` (UTC) | `timestamp with time zone` | appointment time, created date |
| A calendar date | `DateOnly` | `date` | date of birth, store opening date |
| A time of day | `TimeOnly` | `time` | store hours, vet availability |
| A weekday | `DayOfWeek` | text | vet availability |

Every `DateTime` is converted to UTC on write (`UtcDateTimeConverter`) and marked UTC on read, so
JSON carries a trailing `Z`. Clients must send instants with an offset, which the Angular
appointment form does.

The design docs keep date and time in separate columns. For instants that's discouraged, because it
loses the time zone and complicates queries. Here an instant is one `timestamptz` column.

Known limitation: vet availability hours are wall-clock times with no time zone, while appointments
are UTC instants. To turn availability into bookable slots correctly, the slot logic needs to know
the clinic's time zone (Pakistan is UTC+5). That's tracked for phase 4.

### 10. Ages are derived, not stored

`Pet.Age` and `PetOwner.Age` are computed from `DateOfBirth`. A stored age is wrong a year later.
The API still returns `age`, but clients send `dateOfBirth`.

### 11. Staff users are linked to their workplace

**Gap:** the `LabTechnician` and `StoreManager` roles existed, but nothing linked those users to a
lab or a store.

**Decision:** `users.lab_id` and `users.store_id` are nullable foreign keys, alongside the existing
`pet_owner_id` and `vet_id`.

### 12. Integrity lives in the database, not only in validators

Check constraints enforce:

- ratings between 1 and 5
- non-negative amounts, fees, prices and stock
- positive order quantities
- a lab discount between 0 and 100
- availability `end_time > start_time`

Email columns are `citext`, PostgreSQL's case-insensitive text type, so `Ann@x.com` and `ann@x.com`
can't both register.

**Phone numbers aren't unique for owners.** A household may share one phone, and owners may sign up
without one. The account's identity is the email, which stays unique. Vets, labs and stores keep
unique phone numbers: admins create them, always with a phone. Migration `PetOwnerPhoneNotUnique` made
the index non-unique; the integration tests caught the problem, since the in-memory tests enforce no
indexes.

### 13. PostgreSQL naming conventions

PostgreSQL folds unquoted identifiers to lower case. Tables, columns, keys and indexes therefore
use **snake_case**, produced by `EFCore.NamingConventions`; for example `pet_owners.contact_number`.
C# keeps PascalCase.

### 14. Medical records, and who may see them

A medical record belongs to a pet. Either a vet writes it (`vet_id` is set) or the owner keeps it
(`vet_id` is null), such as a vaccination card from another clinic.

| | Read | Write | Edit | Delete |
|---|---|---|---|---|
| The pet's owner | ✓ | ✓ | their own records | their own records |
| A vet who has had an appointment with the pet | ✓ | ✓ | their own records | ✗ (correct it instead) |
| Admin | ✓ | ✓ | ✓ | ✓ |
| Any other owner or vet, lab technicians, store managers | ✗ | ✗ | ✗ | ✗ |

Anyone without read access gets **404**, as if the pet had no records, so ids can't be probed. A
user who can read a record but not edit it gets **403**. The `records.*` permissions decide who may
use the endpoints at all, and the service checks the row-level rules in the table.

### 15. Files live in the database, behind their owner

**Gap:** uploads were saved to the server's disk by a generic `/api/fileupload` endpoint. Nothing
recorded who owned a file, and any signed-in user could delete any file by name. Render's disk is
also wiped on every deploy.

**Decision:** an upload is a `stored_files` row (name, type, size, SHA-256, who uploaded it, when),
with its bytes in a separate `stored_file_contents` table (`bytea`). Loading a record and its
attachment's name never reads the bytes. Every file is attached to something:
`medical_records.attachment_file_id` or `lab_appointment_tests.result_file_id`.

A file has no access rules of its own. You upload, download and delete it through what it is
attached to (`/api/medical-records/{id}/attachment`,
`/api/appointments/lab/{id}/tests/{testId}/result-file`), and that parent's access check applies.
Files have no public URL.

Uploads are checked before they are stored:

- PDF, PNG, JPEG and WebP only, recognised by their first bytes. The client's Content-Type and the
  file name are not trusted, and a name whose extension disagrees with the content is refused.
- At most `FileUploadSettings:MaxFileSizeBytes` (5 MB), counted while reading rather than trusting
  the declared length.
- The name loses any folder part and control characters. It is only used as the download name;
  files are stored by id (a time-ordered UUID v7).

Downloads are sent with `Content-Disposition: attachment` and `Cache-Control: private, no-store`.
Replacing or removing an attachment deletes the old file in the same transaction as the change.

The database was chosen because Render's free tier has no persistent disk and this keeps the
project to a single account. A 5 MB limit keeps it well inside Neon's free storage. A busier
deployment would move the bytes to object storage, such as S3 or Cloudflare R2: the
`stored_file_contents` table would become an object key, and only `StoredFileRepository` would
change.

### 16. One catalogue, with each pharmacy's and lab's own prices

**Gap:** medicines and lab tests had one price for everyone, every lab offered every test, and staff
had no way to change any of it.

**Decision:** the shared catalogues (`medicines`, `lab_tests`) stay, and a pharmacy or lab stores only
how it differs:

| | Where | No value means |
|---|---|---|
| A pharmacy's price | `inventories.price` | the catalogue price |
| A lab's fee, before its discount | `lab_test_settings.fee` | the catalogue fee |
| Whether a lab offers a test | `lab_test_settings.is_offered` | offered |

- **Nothing to set up:** a new test or lab works without any rows, and a changed catalogue price reaches
  everyone who hasn't set their own.
- **Past orders and bookings keep what they were charged** (`unit_price` and `fee` are copied when placed).
- **Admins keep the catalogue** (`/api/catalogue`, permission `catalogue.manage`). Items are retired
  (`is_active = false`), never deleted, since past orders, bookings and results refer to them. Retiring takes
  a medicine off every shelf and a test off every lab's list; restoring brings them back.
- **No duplicates:** a medicine is its name and strength, a test its name. The service checks this, not a unique
  index, because older data may already hold duplicates.
- **Stock edits can't undo sales:** the manager's save carries the quantity they were looking at
  (`expectedQuantity`). If an order changed it meanwhile, the API answers 409 and the page reloads. The
  row version covers an order at the very same moment.

## Seeding

| What | How | Why |
|---|---|---|
| Roles, permissions, role-permission matrix, medicine types | `HasData` in the migration (`ReferenceDataSeed`) | Every environment needs identical rows and ids. The matrix is defined once in code, in `RoleDefinitions`, and a test checks it against the permission constants. |
| The first admin account | `OlaVet.DataSeeder admin` | Its password is a secret, so it comes from configuration, never source. |
| Demo data | `OlaVet.DataSeeder demo` | Environment-specific, and never in production. |

## Changing the schema

```bash
# 1. Change entities or configurations
# 2. Add a migration (review the generated code before committing)
dotnet ef migrations add <DescriptiveName> --project OlaVet.Infrastructure --startup-project OlaVet.API
# 3. Apply it to your database
dotnet ef database update --project OlaVet.Infrastructure --startup-project OlaVet.API
```

CI fails if the model changes without a matching migration (`dotnet ef migrations
has-pending-model-changes`). Run `dotnet tool restore` once to get the pinned `dotnet-ef` version.
