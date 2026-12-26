# OlaVet: original design documents

These are the original design artefacts the project was built from. The images are
kept as-is; this page transcribes them so the requirements are searchable and can be
reviewed in pull requests.

| File | What it is |
|---|---|
| [requirements-notes.jpeg](requirements-notes.jpeg) | Handwritten problem statement and entity list |
| [er-sketch-1-draft.jpeg](er-sketch-1-draft.jpeg) | First hand-drawn ER sketch (pencil, no cardinality) |
| [er-sketch-2.jpeg](er-sketch-2.jpeg) | Second ER sketch (crow's-foot notation) |
| [er-sketch-3-final.jpeg](er-sketch-3-final.jpeg) | Final hand-drawn "ERD for OlaVet" |
| [table-spec.docx](table-spec.docx) | Table-by-table column specification |
| [erd-vet.png](erd-vet.png) | SQL Server diagram: owners, pets, vets, vet appointments/payments/reviews |
| [erd-lab.png](erd-lab.png) | SQL Server diagram: labs, lab tests, lab appointments/payments/reviews |
| [erd-medicine-store.png](erd-medicine-store.png) | SQL Server diagram: stores, inventory, medicines, orders/payments/reviews |

The SQL Server diagrams show column names and keys only (no types or nullability);
every relationship drawn is one-to-many.

## Problem statement (from the handwritten notes)

> OlaVet is a healthcare platform that facilitates interaction between pet owners and
> vets. A pet owner registers and manages their pets' profiles, including medical history
> and appointments. They can also request lab tests and order medicine. Appointments are
> of two types, clinic and video conferencing, and the pet owner selects a vet for each
> appointment. They can also select a lab for lab tests. Each vet and lab gets reviews
> against its appointments and lab tests respectively. The pet owner pays the vet for
> appointments, the lab for lab tests and the store for medicine. In this way health
> services are provided for pets.

Entities listed in the notes: pet owner, vet, pet, appointments (clinic / video
conference), medical record, review/feedback, payment, medicine order, lab tests.

## Roles

- **Pet owner** is the main actor.
- **Vet**
- **Lab**
- **Medicine store**

No administrator role appears in the original documents. The code defines the roles
`Admin`, `Vet`, `PetOwner`, `LabTechnician` (for labs) and `StoreManager` (for stores).

## Use cases

- An owner registers and manages their profile and wallet.
- An owner manages pet profiles.
- An owner manages and updates medical records: diagnosis, treatment notes, and a
  record type of prescription, report, invoice, vaccine or other.
- An owner browses vets by specialization, clinic location, fee, qualifications,
  services and availability, then books a clinic or video appointment for a pet.
  The vet accepts the appointment.
- An owner chooses a lab and books lab tests for a pet. The lab analyses the tests and
  produces results.
- An owner orders medicine from a store. Each store keeps an inventory.
- An owner pays the vet per appointment, the lab per lab appointment and the store per
  order.
- An owner leaves a rating out of 5 with comments on a vet appointment, a lab
  appointment or a medicine order.

## Business rules

- A vet appointment's type is either **clinic** or **video conferencing**.
- Vet and lab appointments have the status **scheduled**, **completed** or **canceled**.
- A medicine order's status is **ordered** or **delivered**.
- An order total is the sum of its line items.
- A rating is out of 5. Each review belongs to exactly one transaction (an appointment
  or an order), one owner and one provider.
- Each payment belongs to one transaction, its provider and the owner.
- A lab's discount is a percentage.
- Medicine types include tablet, capsule, injection, bandage and others.
- Stores have opening and closing times.
- Vets have availability or time slots.

## Known gaps and inconsistencies between the documents

These need a decision when the data model is finalised. They are tracked in phase 2 of
the roadmap in the root README.

1. **Vet availability** is in the docx but has no table in any ERD.
2. **Lab tests per appointment:**
   - The docx has a per-appointment test-details table, with results.
   - The ERD has a single `TestId` on `LabAppointment`.
   - Neither stores results.
   - `LabTest` has no link to `Lab`.
3. **MedicalRecord** is in the docx and all the sketches, but in none of the ERD diagrams.
4. **MedicineOrder has no StoreId.** The store is reachable only through payment or
   review. The foreign key is named `MedicineOrderId`, but the primary key is `OrderId`.
5. **The MedicineType foreign key points the wrong way:** `MedicineType.MedicineId`
   should be `Medicine.MedicineTypeId`.
6. **Medicine–store cardinality:**
   - The sketches show store 1:N medicine.
   - The ERD shows M:N via `Inventory`, with quantity.
   - The docx also puts `Quantity` on `Medicine`.
7. **Date and time:** the docx keeps them separate, while the ERDs use one `DateTime`.
8. **Types and statuses:** the docx models them as lookup tables, while the ERDs use
   plain columns. Only `MedicineType` became a table.
9. **"Vet accepts appointment"** implies a pending or requested state that the status
   list doesn't include.
10. **Payments and reviews:**
    - The sketches show a single Payment and a single Review entity.
    - The docx and ERD split each into vet, lab and store variants.
    - The final sketch has no store review.
11. **Typos in the docx:**
    - The pet owner's primary key is written as "Pet Id".
    - The store-payment section is headed "Vet payment".
12. **Extra columns in the ERD:** the ERD adds `PetWeight` and `Color` to `Pet`, and
    `Gender` to `Vet`. None of these are in the docx.
