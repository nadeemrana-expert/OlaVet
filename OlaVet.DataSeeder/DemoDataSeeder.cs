// =============================================
// File: OlaVet.DataSeeder/DemoDataSeeder.cs
// Generates a small, internally consistent demo dataset for development and demos.
// =============================================

using Bogus;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Infrastructure.Data;
using static OlaVet.DataSeeder.DemoDictionaries;

namespace OlaVet.DataSeeder;

/// <summary>
/// Fills an empty database with demo data that obeys the same rules as the real application:
/// <list type="bullet">
///   <item>past appointments are Completed/Cancelled/NoShow, future ones Pending/Confirmed;</item>
///   <item>a vet is never double-booked (matches the partial unique index);</item>
///   <item>fees and prices are snapshotted on line items;</item>
///   <item>each owner's wallet balance equals the sum of their wallet ledger.</item>
/// </list>
/// Runs only on a database without pet owners, so it can't duplicate data.
/// </summary>
public sealed class DemoDataSeeder(
    OlaVetDbContext db,
    IPasswordHasher passwordHasher,
    IOptions<SeedOptions> options,
    ILogger<DemoDataSeeder> logger)
{
    private static readonly string[] Species = ["Dog", "Cat", "Bird", "Rabbit"];
    private static readonly string[] LabSpecializations = ["Pathology", "Radiology", "Microbiology", "Biochemistry"];

    private readonly SeedOptions _seed = options.Value;
    private readonly DateTime _now = DateTime.UtcNow;
    private Faker _f = null!;

    public async Task RunAsync()
    {
        if (await db.PetOwners.AnyAsync())
        {
            logger.LogInformation("Database already contains pet owners; skipping demo data.");
            return;
        }

        if (string.IsNullOrWhiteSpace(_seed.DemoUserPassword))
        {
            throw new SeedConfigurationException(
                "Set Seed:DemoUserPassword first (the password for every demo account), e.g.\n" +
                "  dotnet user-secrets set \"Seed:DemoUserPassword\" \"<password>\" --project OlaVet.API");
        }

        Randomizer.Seed = new Random(_seed.RandomSeed);
        _f = new Faker("en");

        // BCrypt is deliberately slow; hash once and reuse for all demo accounts.
        var demoPasswordHash = passwordHasher.HashPassword(_seed.DemoUserPassword);
        var roleIds = await db.Roles.ToDictionaryAsync(r => r.Name, r => r.RoleId);
        var medicineTypeIds = await db.MedicineTypes.Select(t => t.MedicineTypeId).ToListAsync();

        var vets = CreateVets(_seed.Vets);
        var labs = CreateLabs(_seed.Labs);
        var labTests = CreateLabTests();
        var medicines = CreateMedicines(medicineTypeIds);
        var stores = CreateStores(_seed.Stores, medicines);
        var owners = CreateOwnersWithPets(_seed.Owners);

        db.AddRange(vets);
        db.AddRange(labs);
        db.AddRange(labTests);
        db.AddRange(medicines);
        db.AddRange(stores);
        db.AddRange(owners);

        CreateVetAppointments(owners, vets);
        CreateLabAppointments(owners, labs, labTests);
        CreateOrders(owners, stores);
        BuildWalletLedgers(owners);

        CreateUsers(owners, vets, labs, stores, demoPasswordHash, roleIds);

        // One SaveChanges = one database transaction: either all demo data is written or none is.
        // (An explicit BeginTransaction isn't allowed with the retrying execution strategy, and isn't needed.)
        await db.SaveChangesAsync();

        logger.LogInformation(
            "Demo data created: {Owners} owners, {Pets} pets, {Vets} vets, {Labs} labs, {Stores} stores, " +
            "{VetAppts} vet appointments, {LabAppts} lab appointments, {Orders} orders. " +
            "Demo accounts use the email shown on each profile and Seed:DemoUserPassword.",
            owners.Count, owners.Sum(o => o.Pets.Count), vets.Count, labs.Count, stores.Count,
            owners.Sum(o => o.VetAppointments.Count), owners.Sum(o => o.LabAppointments.Count),
            owners.Sum(o => o.MedicineOrders.Count));
    }

    // ------------------------------------------------------------------ providers

    private List<Vet> CreateVets(int count) => Enumerable.Range(1, count).Select(i =>
    {
        var name = $"Dr. {PersonName(out _)}";
        var vet = new Vet
        {
            VetName = name,
            Specialization = _f.PickRandom(VetSpecializations),
            ClinicLocation = $"{_f.PickRandom(LahoreLocalities)}, Lahore",
            Fee = _f.Random.Int(15, 60) * 100m, // PKR 1,500 - 6,000
            ContactNumber = Phone(),
            Email = $"vet{i}@demo.olavet.local",
            YearsOfExperience = _f.Random.Int(2, 25),
            LicenseNumber = $"PVMC-{_f.Random.Int(10000, 99999)}",
        };

        vet.EducationQualifications.Add(new EducationQualification
        {
            QualificationName = _f.PickRandom(VetEducationQualifications),
            Institute = _f.PickRandom(VetEducationInstitutes),
            YearOfDegree = _now.Year - vet.YearsOfExperience!.Value,
        });

        foreach (var service in _f.PickRandom(VetServices, 3))
        {
            vet.Services.Add(new Service { ServiceType = service, ServiceFee = vet.Fee });
        }

        // Monday to Friday, 09:00-17:00, 30-minute slots; some vets also work Saturday mornings.
        foreach (var day in new[] { DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday, DayOfWeek.Friday })
        {
            vet.Availabilities.Add(new VetAvailability { DayOfWeek = day, StartTime = new(9, 0), EndTime = new(17, 0) });
        }

        if (_f.Random.Bool())
        {
            vet.Availabilities.Add(new VetAvailability { DayOfWeek = DayOfWeek.Saturday, StartTime = new(9, 0), EndTime = new(13, 0) });
        }

        return vet;
    }).ToList();

    private List<Lab> CreateLabs(int count) => _f.PickRandom(LahoreLocalities, count).Select(locality => new Lab // one per locality, so names differ
    {
        LabName = $"{locality} Veterinary Diagnostics",
        LabAddress = $"{_f.Random.Int(1, 200)} {_f.PickRandom(StreetNames)}, Lahore",
        WaitTime = _f.Random.Int(1, 48),
        Experience = _f.Random.Int(1, 20),
        ContactNumber = Phone(),
        Discount = _f.PickRandom(0m, 5m, 10m, 15m),
        Specialization = _f.PickRandom(LabSpecializations),
    }).ToList();

    private static List<LabTest> CreateLabTests() =>
    [
        new() { LabTestName = "Complete Blood Count", LabTestType = "Haematology", TestFee = 2500, TurnaroundTimeHours = 24 },
        new() { LabTestName = "Liver Function Test", LabTestType = "Biochemistry", TestFee = 3500, TurnaroundTimeHours = 24 },
        new() { LabTestName = "Kidney Function Test", LabTestType = "Biochemistry", TestFee = 3500, TurnaroundTimeHours = 24 },
        new() { LabTestName = "Urinalysis", LabTestType = "Pathology", TestFee = 1500, TurnaroundTimeHours = 12 },
        new() { LabTestName = "Faecal Examination", LabTestType = "Parasitology", TestFee = 1200, TurnaroundTimeHours = 12 },
        new() { LabTestName = "Skin Scraping", LabTestType = "Dermatology", TestFee = 1800, TurnaroundTimeHours = 48 },
        new() { LabTestName = "Thoracic X-Ray", LabTestType = "Radiology", TestFee = 5000, TurnaroundTimeHours = 4 },
        new() { LabTestName = "Abdominal Ultrasound", LabTestType = "Radiology", TestFee = 6000, TurnaroundTimeHours = 4 },
        new() { LabTestName = "Thyroid Panel (T4)", LabTestType = "Endocrinology", TestFee = 4500, TurnaroundTimeHours = 72 },
        new() { LabTestName = "Bacterial Culture & Sensitivity", LabTestType = "Microbiology", TestFee = 5500, TurnaroundTimeHours = 72 },
    ];

    private List<Medicine> CreateMedicines(List<int> medicineTypeIds) => MedicineNames.Select(name => new Medicine
    {
        MedicineName = name,
        MG = _f.PickRandom(5, 10, 25, 50, 100, 250, 500),
        Price = _f.Random.Int(3, 60) * 50m, // PKR 150 - 3,000
        MedicineTypeId = _f.PickRandom(medicineTypeIds),
        Manufacturer = _f.PickRandom(Manufacturers),
        RequiresPrescription = _f.Random.Bool(0.6f),
    }).ToList();

    private List<Store> CreateStores(int count, List<Medicine> medicines) => _f.PickRandom(LahoreLocalities, count).Select(locality =>
    {
        var store = new Store
        {
            StoreName = $"{locality} Pet Pharmacy",
            StoreAddress = $"{_f.Random.Int(1, 200)} {_f.PickRandom(StreetNames)}, Lahore",
            Since = DateOnly.FromDateTime(_now.AddYears(-_f.Random.Int(1, 15))),
            OpeningTime = new TimeOnly(_f.PickRandom(8, 9, 10), 0),
            ClosingTime = new TimeOnly(_f.PickRandom(20, 21, 22), 0),
            ContactNumber = Phone(),
        };

        foreach (var medicine in _f.PickRandom(medicines, medicines.Count * 2 / 3))
        {
            store.Inventories.Add(new Inventory
            {
                Medicine = medicine,
                Quantity = _f.Random.Int(0, 200),
                LastRestocked = _now.AddDays(-_f.Random.Int(1, 60)),
            });
        }

        return store;
    }).ToList();

    // ------------------------------------------------------------------ owners

    private List<PetOwner> CreateOwnersWithPets(int count) => Enumerable.Range(1, count).Select(i =>
    {
        var owner = new PetOwner
        {
            OwnerName = PersonName(out var gender),
            Gender = gender,
            Email = $"owner{i}@demo.olavet.local",
            ContactNumber = Phone(),
            HomeAddress = $"House {_f.Random.Int(1, 500)}, {_f.PickRandom(StreetNames)}, {_f.PickRandom(LahoreLocalities)}, Lahore",
            DateOfBirth = DateOnly.FromDateTime(_now.AddYears(-_f.Random.Int(19, 70)).AddDays(-_f.Random.Int(0, 364))),
            CreatedDate = _now.AddDays(-_f.Random.Int(200, 720)),
        };
        owner.RegistrationDate = owner.CreatedDate;

        for (var p = 0; p < _f.Random.WeightedRandom([1, 2, 3], [0.55f, 0.3f, 0.15f]); p++)
        {
            var species = _f.PickRandom(Species);
            owner.Pets.Add(new Pet
            {
                Name = _f.Name.FirstName(),
                Species = species,
                Breed = species switch
                {
                    "Dog" => _f.PickRandom(DogBreeds),
                    "Cat" => _f.PickRandom(CatBreeds),
                    "Bird" => _f.PickRandom(BirdTypes),
                    _ => null,
                },
                Gender = _f.PickRandom("Male", "Female"),
                Color = _f.PickRandom(PetColors),
                PetWeight = species switch
                {
                    "Dog" => Math.Round(_f.Random.Decimal(4, 40), 1),
                    "Cat" => Math.Round(_f.Random.Decimal(2, 7), 1),
                    "Bird" => Math.Round(_f.Random.Decimal(0.05m, 1.5m), 2),
                    _ => Math.Round(_f.Random.Decimal(1, 4), 1),
                },
                DateOfBirth = DateOnly.FromDateTime(_now.AddDays(-_f.Random.Int(60, 365 * 14))),
                RegistrationDate = owner.CreatedDate,
                CreatedDate = owner.CreatedDate,
            });
        }

        return owner;
    }).ToList();

    // ------------------------------------------------------------------ vet appointments

    private void CreateVetAppointments(List<PetOwner> owners, List<Vet> vets)
    {
        var booked = new HashSet<(Vet, DateTime)>();

        foreach (var owner in owners)
        foreach (var pet in owner.Pets)
        foreach (var _ in Enumerable.Range(0, _f.Random.Int(1, 4)))
        {
            var vet = _f.PickRandom(vets);
            if (NextFreeSlot(vet, booked) is not { } when)
            {
                continue;
            }

            var isPast = when < _now;
            var status = isPast
                ? _f.Random.WeightedRandom(
                    [AppointmentStatus.Completed, AppointmentStatus.Cancelled, AppointmentStatus.NoShow, AppointmentStatus.Rejected],
                    [0.8f, 0.1f, 0.05f, 0.05f])
                : _f.Random.WeightedRandom([AppointmentStatus.Pending, AppointmentStatus.Confirmed], [0.4f, 0.6f]);

            if (status.IsActive())
            {
                booked.Add((vet, when));
            }

            var appointment = new VetAppointment
            {
                Pet = pet,
                PetOwner = owner,
                Vet = vet,
                AppointmentType = _f.Random.WeightedRandom([AppointmentType.Clinic, AppointmentType.Video], [0.75f, 0.25f]),
                Status = status,
                AppointmentDateTime = when,
                Reason = _f.PickRandom(AppointmentReasons),
                CreatedDate = when.AddDays(-_f.Random.Int(1, 14)),
                CompletedDate = status == AppointmentStatus.Completed ? when.AddMinutes(30) : null,
            };
            owner.VetAppointments.Add(appointment);

            if (status != AppointmentStatus.Completed)
            {
                continue;
            }

            appointment.VetPayment = new VetPayment
            {
                PetOwner = owner,
                Vet = vet,
                Amount = vet.Fee,
                PaymentMethod = PaymentMethod.Wallet,
                PaymentDateTime = when.AddMinutes(30),
                TransactionId = TransactionId(),
            };

            pet.MedicalRecords.Add(new MedicalRecord
            {
                PetOwner = owner,
                Vet = vet,
                RecordType = _f.Random.WeightedRandom(
                    [MedicalRecordType.Report, MedicalRecordType.Prescription, MedicalRecordType.Vaccination, MedicalRecordType.Invoice],
                    [0.4f, 0.35f, 0.2f, 0.05f]),
                RecordDate = when.AddMinutes(30),
                Diagnosis = _f.PickRandom(Diagnoses),
                TreatmentDescription = _f.PickRandom(Treatments),
            });

            if (_f.Random.Bool(0.6f))
            {
                appointment.VetReview = new VetReview
                {
                    PetOwner = owner,
                    Vet = vet,
                    Rating = Rating(),
                    Comments = _f.PickRandom(ReviewComments),
                    ReviewDateTime = when.AddDays(_f.Random.Int(0, 3)).AddHours(2),
                };
            }
        }
    }

    /// <summary>A random 30-minute slot within the vet's working hours, 120 days back to 30 days ahead.</summary>
    private DateTime? NextFreeSlot(Vet vet, HashSet<(Vet, DateTime)> booked)
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var day = _now.Date.AddDays(_f.Random.Int(-120, 30));
            var availability = vet.Availabilities.FirstOrDefault(a => a.DayOfWeek == day.DayOfWeek);
            if (availability is null)
            {
                continue;
            }

            var slots = (int)((availability.EndTime - availability.StartTime).TotalMinutes / availability.SlotDurationMinutes);
            var slot = DateTime.SpecifyKind(
                day + availability.StartTime.ToTimeSpan() + TimeSpan.FromMinutes(_f.Random.Int(0, slots - 1) * availability.SlotDurationMinutes),
                DateTimeKind.Utc);

            if (!booked.Contains((vet, slot)))
            {
                return slot;
            }
        }

        return null;
    }

    // ------------------------------------------------------------------ lab appointments

    private void CreateLabAppointments(List<PetOwner> owners, List<Lab> labs, List<LabTest> tests)
    {
        foreach (var owner in _f.PickRandom(owners, owners.Count / 2))
        {
            var pet = _f.PickRandom(owner.Pets.ToList());
            var lab = _f.PickRandom(labs);
            var when = _now.Date.AddDays(_f.Random.Int(-90, 14)).AddHours(_f.Random.Int(9, 16));
            when = DateTime.SpecifyKind(when, DateTimeKind.Utc);
            var isPast = when < _now;
            var status = isPast
                ? _f.Random.WeightedRandom([AppointmentStatus.Completed, AppointmentStatus.Cancelled], [0.85f, 0.15f])
                : _f.Random.WeightedRandom([AppointmentStatus.Pending, AppointmentStatus.Confirmed], [0.5f, 0.5f]);

            var appointment = new LabAppointment
            {
                Pet = pet,
                PetOwner = owner,
                Lab = lab,
                Status = status,
                AppointmentDateTime = when,
                CreatedDate = when.AddDays(-_f.Random.Int(1, 7)),
                CompletedDate = status == AppointmentStatus.Completed ? when.AddHours(4) : null,
            };

            foreach (var test in _f.PickRandom(tests, _f.Random.Int(1, 3)))
            {
                appointment.LabAppointmentTests.Add(new LabAppointmentTest
                {
                    LabTest = test,
                    Fee = Math.Round(test.TestFee * (1 - lab.Discount / 100m), 2),
                    TestResult = status == AppointmentStatus.Completed ? "Within normal reference range." : null,
                    ResultDate = status == AppointmentStatus.Completed ? when.AddHours(test.TurnaroundTimeHours ?? 24) : null,
                });
            }

            owner.LabAppointments.Add(appointment);

            if (status != AppointmentStatus.Completed)
            {
                continue;
            }

            appointment.LabPayment = new LabPayment
            {
                PetOwner = owner,
                Lab = lab,
                Amount = appointment.LabAppointmentTests.Sum(t => t.Fee),
                PaymentMethod = PaymentMethod.Wallet,
                PaymentDateTime = when,
                TransactionId = TransactionId(),
            };

            if (_f.Random.Bool(0.5f))
            {
                appointment.LabReview = new LabReview
                {
                    PetOwner = owner,
                    Lab = lab,
                    Rating = Rating(),
                    Comments = _f.PickRandom(ReviewComments),
                    ReviewDateTime = when.AddDays(1),
                };
            }
        }
    }

    // ------------------------------------------------------------------ medicine orders

    private void CreateOrders(List<PetOwner> owners, List<Store> stores)
    {
        foreach (var owner in _f.PickRandom(owners, owners.Count * 3 / 4))
        foreach (var _ in Enumerable.Range(0, _f.Random.Int(1, 2)))
        {
            var store = _f.PickRandom(stores);
            var inStock = store.Inventories.Where(i => i.Quantity > 0).ToList();
            if (inStock.Count == 0)
            {
                continue;
            }

            var placed = DateTime.SpecifyKind(_now.AddDays(-_f.Random.Int(0, 90)).AddHours(-_f.Random.Int(0, 12)), DateTimeKind.Utc);
            var ageDays = (_now - placed).TotalDays;
            var status = ageDays > 7
                ? _f.Random.WeightedRandom([OrderStatus.Delivered, OrderStatus.Cancelled], [0.9f, 0.1f])
                : _f.PickRandom(OrderStatus.Pending, OrderStatus.Confirmed, OrderStatus.Dispatched, OrderStatus.Delivered);

            var order = new MedicineOrder
            {
                PetOwner = owner,
                Store = store,
                Status = status,
                OrderDateTime = placed,
                DeliveryAddress = owner.HomeAddress,
                DeliveredDate = status == OrderStatus.Delivered ? placed.AddDays(_f.Random.Int(1, 3)) : null,
            };

            foreach (var line in _f.PickRandom(inStock, Math.Min(inStock.Count, _f.Random.Int(1, 3))))
            {
                var quantity = Math.Min(line.Quantity, _f.Random.Int(1, 3));
                order.MedicineOrderDetails.Add(new MedicineOrderDetail
                {
                    Medicine = line.Medicine,
                    Quantity = quantity,
                    UnitPrice = line.Medicine.Price, // price snapshot at order time
                });

                if (status != OrderStatus.Cancelled)
                {
                    line.Quantity -= quantity; // stock leaves the shelf once the order is accepted
                }
            }

            order.TotalAmount = order.MedicineOrderDetails.Sum(d => d.Subtotal);
            owner.MedicineOrders.Add(order);

            if (status == OrderStatus.Delivered)
            {
                order.StorePayment = new StorePayment
                {
                    PetOwner = owner,
                    Store = store,
                    Amount = order.TotalAmount,
                    PaymentMethod = PaymentMethod.Wallet,
                    PaymentDateTime = placed,
                    TransactionId = TransactionId(),
                };

                if (_f.Random.Bool(0.4f))
                {
                    order.StoreReview = new StoreReview
                    {
                        PetOwner = owner,
                        Store = store,
                        Rating = Rating(),
                        Comments = _f.PickRandom(ReviewComments),
                        ReviewDateTime = order.DeliveredDate!.Value.AddHours(5),
                    };
                }
            }
        }
    }

    // ------------------------------------------------------------------ wallet

    /// <summary>
    /// Replays each owner's payments in time order, topping the wallet up whenever a payment would make it
    /// negative, then sets <see cref="PetOwner.Wallet"/> to the final running total.
    /// </summary>
    private void BuildWalletLedgers(List<PetOwner> owners)
    {
        foreach (var owner in owners)
        {
            var payments = owner.VetAppointments.Where(a => a.VetPayment != null)
                .Select(a => (When: a.VetPayment!.PaymentDateTime, a.VetPayment.Amount, Reference: $"Vet appointment on {a.AppointmentDateTime:yyyy-MM-dd}"))
                .Concat(owner.LabAppointments.Where(a => a.LabPayment != null)
                    .Select(a => (When: a.LabPayment!.PaymentDateTime, a.LabPayment.Amount, Reference: $"Lab tests at {a.Lab.LabName}")))
                .Concat(owner.MedicineOrders.Where(o => o.StorePayment != null)
                    .Select(o => (When: o.StorePayment!.PaymentDateTime, o.StorePayment.Amount, Reference: $"Medicine order from {o.Store.StoreName}")))
                .OrderBy(p => p.When)
                .ToList();

            var balance = 0m;
            void TopUp(DateTime when, decimal amount)
            {
                balance += amount;
                owner.WalletTransactions.Add(new WalletTransaction
                {
                    Type = WalletTransactionType.TopUp, Amount = amount, BalanceAfter = balance,
                    Reference = "Wallet top-up", CreatedAt = when,
                });
            }

            TopUp(owner.CreatedDate, _f.Random.Int(10, 40) * 1000m);

            foreach (var payment in payments)
            {
                if (balance < payment.Amount)
                {
                    TopUp(payment.When.AddMinutes(-5), Math.Ceiling((payment.Amount - balance) / 1000m) * 1000m + 5000m);
                }

                balance -= payment.Amount;
                owner.WalletTransactions.Add(new WalletTransaction
                {
                    Type = WalletTransactionType.Payment, Amount = -payment.Amount, BalanceAfter = balance,
                    Reference = payment.Reference, CreatedAt = payment.When,
                });
            }

            owner.Wallet = balance;
        }
    }

    // ------------------------------------------------------------------ user accounts

    private void CreateUsers(List<PetOwner> owners, List<Vet> vets, List<Lab> labs, List<Store> stores,
        string passwordHash, Dictionary<string, int> roleIds)
    {
        ApplicationUser User(string email, string fullName, string role)
        {
            var parts = fullName.Replace("Dr. ", "").Split(' ', 2);
            var user = new ApplicationUser
            {
                Email = email,
                PasswordHash = passwordHash,
                FirstName = parts[0],
                LastName = parts.Length > 1 ? parts[1] : "",
                EmailConfirmed = true,
                GdprConsentGiven = true,
                GdprConsentDate = _now,
            };
            user.UserRoles.Add(new UserRole { RoleId = roleIds[role] });
            db.Users.Add(user);
            return user;
        }

        foreach (var owner in owners)
        {
            User(owner.Email, owner.OwnerName, RoleNames.PetOwner).PetOwner = owner;
        }

        foreach (var vet in vets)
        {
            User(vet.Email!, vet.VetName, RoleNames.Vet).Vet = vet;
        }

        for (var i = 0; i < labs.Count; i++)
        {
            User($"lab{i + 1}@demo.olavet.local", PersonName(out _), RoleNames.LabTechnician).Lab = labs[i];
        }

        for (var i = 0; i < stores.Count; i++)
        {
            User($"store{i + 1}@demo.olavet.local", PersonName(out _), RoleNames.StoreManager).Store = stores[i];
        }
    }

    // ------------------------------------------------------------------ helpers

    private string PersonName(out string gender)
    {
        gender = _f.PickRandom("Male", "Female");
        var first = gender == "Male" ? _f.PickRandom(PakistaniMaleFirstNames) : _f.PickRandom(PakistaniFemaleFirstNames);
        return $"{first} {_f.PickRandom(PakistaniLastNames)}";
    }

    private string Phone() => $"+92-3{_f.Random.Int(0, 4)}{_f.Random.Int(0, 9)}-{_f.Random.Int(1000000, 9999999)}";

    private string TransactionId() => $"TXN-{_f.Random.AlphaNumeric(12).ToUpperInvariant()}";

    private int Rating() => _f.Random.WeightedRandom([5, 4, 3, 2, 1], [0.45f, 0.3f, 0.15f, 0.06f, 0.04f]);
}
