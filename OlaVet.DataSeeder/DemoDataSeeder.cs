// =============================================
// File: OlaVet.DataSeeder/DemoDataSeeder.cs
// Fills an empty database with a small clinic world that has a past, a today and a next few weeks.
// =============================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OlaVet.Application.Common;
using OlaVet.Application.Security;
using OlaVet.Application.Services.Interfaces;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;
using OlaVet.Infrastructure.Data;

namespace OlaVet.DataSeeder;

/// <summary>
/// Demo data that obeys the same rules as the application:
/// <list type="bullet">
///   <item>visits start on one of the vet's slots, in the clinic's time zone, and never two at once;</item>
///   <item>fees and prices are copied onto the visit or order, and paid from the wallet when booking;</item>
///   <item>whatever is cancelled or rejected is refunded;</item>
///   <item>a wallet's balance is the sum of its ledger.</item>
/// </list>
/// Who and what is in <see cref="DemoPeople"/> and <see cref="DemoCare"/>; this class decides when. Runs only on a
/// database without pet owners, so it can't duplicate data.
/// </summary>
public sealed class DemoDataSeeder(
    OlaVetDbContext db,
    IPasswordHasher passwordHasher,
    IOptions<SeedOptions> options,
    IOptions<ClinicSettings> clinic,
    ILogger<DemoDataSeeder> logger)
{
    private sealed record VetOnDuty(DemoVet Demo, Vet Vet, HashSet<DateTime> Booked);
    private sealed record OpenLab(DemoLab Demo, Lab Lab);
    private sealed record Patient(DemoPet Demo, Pet Pet, PetOwner Owner);

    /// <summary>Money in or out of a wallet. Replayed in order of time once everything is planned.</summary>
    private sealed record WalletEvent(DateTime At, PetOwner Owner, string Reference, IWalletPayment Payment, bool IsRefund);

    private readonly SeedOptions _seed = options.Value;
    private readonly TimeZoneInfo _zone = clinic.Value.TimeZoneInfo;
    private readonly Random _random = new(options.Value.RandomSeed);
    private readonly DateTime _now = DateTime.UtcNow;
    private readonly List<WalletEvent> _wallets = [];

    private List<VetOnDuty> _vets = [];
    private List<OpenLab> _labs = [];
    private List<Store> _stores = [];
    private List<Patient> _patients = [];
    private readonly HashSet<string> _ahead = []; // what pets are coming in for
    private Dictionary<string, LabTest> _tests = [];
    private Dictionary<string, Medicine> _medicines = [];
    private readonly List<(PetOwner By, Pet Pet, VetReview Review)> _vetReviews = [];
    private readonly List<(PetOwner By, Pet Pet, LabReview Review)> _labReviews = [];
    private readonly List<(PetOwner By, Pet Pet, StoreReview Review)> _storeReviews = [];

    private DateOnly Today => ClinicTime.LocalDate(_now, _zone);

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

        var medicineTypes = await db.MedicineTypes.ToDictionaryAsync(t => t.TypeName, t => t.MedicineTypeId);
        _tests = DemoCare.LabTests.ToDictionary(t => t.Name, t => new LabTest
        {
            LabTestName = t.Name, LabTestType = t.Type, LabTestDescription = t.Description, TestFee = t.Fee, TurnaroundTimeHours = t.Hours,
        });
        _medicines = DemoCare.Medicines.ToDictionary(m => m.Name, m => new Medicine
        {
            MedicineName = m.Name, MG = m.Mg, Price = m.Price, MedicineTypeId = medicineTypes[m.Type], Manufacturer = m.Maker,
            Description = m.Description, RequiresPrescription = m.Prescription,
        });
        db.AddRange(_tests.Values);
        db.AddRange(_medicines.Values);

        _vets = DemoPeople.Vets.Take(_seed.Vets).Select((v, i) => new VetOnDuty(v, CreateVet(v, i + 1), [])).ToList();
        _labs = DemoPeople.Labs.Take(_seed.Labs).Select((l, i) => new OpenLab(l, CreateLab(l, i + 1))).ToList();
        _stores = DemoPeople.Stores.Take(_seed.Stores).Select((s, i) => CreateStore(s, i + 1)).ToList();
        var owners = DemoPeople.Households.Take(_seed.Owners).Select((h, i) => CreateHousehold(h, i + 1)).ToList();

        db.AddRange(_vets.Select(v => v.Vet));
        db.AddRange(_stores);
        db.AddRange(owners);

        foreach (var patient in _patients)
        {
            LiveThrough(patient);
        }

        KeepStaffBusy();
        LetOwnersTalk();
        SettleWallets(owners);
        await CreateAccountsAsync(owners);

        // In the order they were placed, or a later order would have a lower number.
        db.MedicineOrders.AddRange(owners.SelectMany(o => o.MedicineOrders).OrderBy(o => o.OrderDateTime));

        // One SaveChanges = one database transaction: either all demo data is written or none is.
        // (An explicit BeginTransaction isn't allowed with the retrying execution strategy, and isn't needed.)
        await db.SaveChangesAsync();

        logger.LogInformation(
            "Demo data created: {Owners} owners, {Pets} pets, {Vets} vets, {Labs} labs, {Stores} stores, " +
            "{VetAppts} vet appointments, {LabAppts} lab appointments, {Orders} orders. " +
            "Demo accounts use the email shown on each profile and Seed:DemoUserPassword.",
            owners.Count, owners.Sum(o => o.Pets.Count), _vets.Count, _labs.Count, _stores.Count,
            owners.Sum(o => o.VetAppointments.Count), owners.Sum(o => o.LabAppointments.Count),
            owners.Sum(o => o.MedicineOrders.Count));
    }

    // ------------------------------------------------------------------ people and places

    private Vet CreateVet(DemoVet demo, int number)
    {
        var vet = new Vet
        {
            VetName = demo.Name, Specialization = demo.Specialization, ClinicLocation = demo.Clinic, Fee = demo.Fee,
            ContactNumber = $"+92 42 0000 0{100 + number}", Email = $"vet{number}@demo.olavet.local",
            YearsOfExperience = demo.Years, LicenseNumber = $"PVMC-DEMO-{number:000}",
        };
        foreach (var (degree, institute, yearsAgo) in demo.Degrees)
        {
            vet.EducationQualifications.Add(new EducationQualification
            {
                QualificationName = degree, Institute = institute, YearOfDegree = Today.Year - yearsAgo,
            });
        }

        foreach (var (name, description, fee) in demo.Services)
        {
            vet.Services.Add(new Service { ServiceType = name, ServiceDescription = description, ServiceFee = fee });
        }

        foreach (var hours in demo.Hours)
        foreach (var day in hours.Days)
        {
            vet.Availabilities.Add(new VetAvailability
            {
                DayOfWeek = day, StartTime = new TimeOnly(hours.From, 0), EndTime = new TimeOnly(hours.To, 0),
                SlotDurationMinutes = demo.SlotMinutes,
            });
        }

        return vet;
    }

    private Lab CreateLab(DemoLab demo, int number)
    {
        var lab = new Lab
        {
            LabName = demo.Name, LabAddress = demo.Address, Specialization = demo.Specialization, Discount = demo.Discount,
            WaitTime = demo.WaitHours, Experience = demo.Years, ContactNumber = $"+92 42 0000 0{200 + number}",
        };
        db.Labs.Add(lab);
        db.LabTestSettings.AddRange(demo.NotOffered.Select(t => new LabTestSetting { Lab = lab, LabTest = _tests[t], IsOffered = false }));
        db.LabTestSettings.AddRange(demo.Prices.Select(p => new LabTestSetting { Lab = lab, LabTest = _tests[p.Test], Fee = p.Fee }));
        return lab;
    }

    private Store CreateStore(DemoStore demo, int number)
    {
        var store = new Store
        {
            StoreName = demo.Name, StoreAddress = demo.Address, Since = Today.AddYears(-demo.YearsOpen).AddDays(-_random.Next(300)),
            OpeningTime = new TimeOnly(demo.Opens, 0), ClosingTime = new TimeOnly(demo.Closes, 0),
            ContactNumber = $"+92 42 0000 0{300 + number}",
        };

        // Most of the catalogue, with a few shelves nearly empty and now and then a price of its own.
        foreach (var medicine in _medicines.Values.Where(_ => Chance(0.85)))
        {
            store.Inventories.Add(new Inventory
            {
                Medicine = medicine,
                Quantity = Chance(0.15) ? _random.Next(0, 6) : _random.Next(12, 90),
                LastRestocked = _now.AddDays(-_random.Next(2, 45)),
                Price = Chance(0.12) ? Math.Round(medicine.Price * 0.095m) * 10 : null, // about 5% less, in tens
            });
        }

        return store;
    }

    private PetOwner CreateHousehold(DemoHousehold demo, int number)
    {
        var joined = AtLocal(Today.AddDays(-_random.Next(330, 700)), _random.Next(9, 22), _random.Next(60));
        var owner = new PetOwner
        {
            OwnerName = demo.Owner, Gender = demo.Gender, Email = $"owner{number}@demo.olavet.local",
            ContactNumber = $"+92 300 0000{100 + number}", HomeAddress = demo.Address,
            DateOfBirth = Today.AddYears(-demo.Age).AddDays(-_random.Next(10, 350)), CreatedDate = joined, RegistrationDate = joined,
        };

        foreach (var pet in demo.Pets)
        {
            var born = Today.AddDays(-(int)(pet.Age * 365.25));
            var registered = Later(joined, AtLocal(born.AddDays(60), 12)); // a young pet joined after its owner did
            var entity = new Pet
            {
                Name = pet.Name, Species = pet.Species, Breed = pet.Breed, Gender = pet.Gender, Color = pet.Color, PetWeight = pet.Weight,
                DateOfBirth = born, CreatedDate = registered, RegistrationDate = registered,
            };
            owner.Pets.Add(entity);
            _patients.Add(new Patient(pet, entity, owner));
        }

        return owner;
    }

    // ------------------------------------------------------------------ a pet's story

    /// <summary>Two or three visits over the past ten months, what followed from each, and for some the next one.</summary>
    private void LiveThrough(Patient patient)
    {
        if (Chance(0.2))
        {
            patient.Pet.MedicalRecords.Add(new MedicalRecord // kept by the owner: no vet wrote it
            {
                PetOwner = patient.Owner, RecordType = MedicalRecordType.Vaccination, RecordDate = patient.Pet.CreatedDate.AddHours(1),
                Diagnosis = "Vaccination card from our previous clinic", TreatmentDescription = "First vaccinations and boosters, all complete.",
            });
        }

        var stories = Shuffle(DemoCare.Visits.Where(v => Fits(v, patient) && VetsFor(v).Count > 0)).ToList();
        foreach (var daysAgo in new[] { _random.Next(200, 300), _random.Next(90, 170), _random.Next(3, 70) })
        {
            if (stories.FirstOrDefault(s => AgeFits(s, patient, daysAgo)) is { } story && (daysAgo < 200 || Chance(0.6)))
            {
                Visit(patient, story, Today.AddDays(-daysAgo));
                stories.RemoveAll(s => s == story || WasSeenFor(patient, s));
            }
        }

        // Something nobody else is coming in for: the same words twice on one page look like a mistake.
        if (stories.FirstOrDefault(s => AgeFits(s, patient, 0) && !_ahead.Contains(s.Reason)) is { } next && Chance(0.3))
        {
            _ahead.Add(next.Reason);
            Visit(patient, next, Today.AddDays(next.Urgent ? 1 : _random.Next(2, 16)));
        }
    }

    /// <summary>Books a visit on the first free day from <paramref name="day"/> on. If it took place, its consequences follow.</summary>
    private void Visit(Patient patient, DemoVisit story, DateOnly day, VetOnDuty? with = null)
    {
        var vet = with ?? Pick(VetsFor(story));
        if (Book(patient, vet, story.Reason, day, story.ByVideo && Chance(0.8)) is not { Status: AppointmentStatus.Completed } visit)
        {
            return;
        }

        Record(patient, vet, visit, story.Record, story.Finding, story.Advice);
        if (story.Tests.Length > 0)
        {
            Test(patient, story.Tests, ClinicTime.LocalDate(visit.AppointmentDateTime, _zone).AddDays(_random.Next(1, 3)), after: visit.CompletedDate);
        }

        for (var orderAt = Awake(visit.CompletedDate!.Value.AddMinutes(_random.Next(30, 1200))); orderAt < _now; orderAt = orderAt.AddDays(_random.Next(27, 32)))
        {
            Order(patient.Owner, story.Medicines, orderAt);
            if (!story.Monthly)
            {
                break;
            }
        }

        if (story.Again is not { } again)
        {
            return;
        }

        var back = ClinicTime.LocalDate(visit.AppointmentDateTime, _zone).AddDays(again.DaysLater);
        if (back <= Today.AddDays(30) && Book(patient, vet, again.Reason, back, byVideo: false, after: visit.CompletedDate) is { Status: AppointmentStatus.Completed } second)
        {
            Record(patient, vet, second, MedicalRecordType.Report, again.Finding, again.Advice);
        }
    }

    private VetAppointment? Book(Patient patient, VetOnDuty vet, string reason, DateOnly day, bool byVideo, DateTime? after = null)
    {
        if (FreeSlot(vet, day) is not { } at)
        {
            return null;
        }

        vet.Booked.Add(at);
        var (booked, status, closed) = Outcome(at, takes: TimeSpan.FromMinutes(vet.Demo.SlotMinutes), after);
        var appointment = new VetAppointment
        {
            Pet = patient.Pet, PetOwner = patient.Owner, Vet = vet.Vet, AppointmentDateTime = at, Reason = reason, Status = status,
            AppointmentType = byVideo ? AppointmentType.Video : AppointmentType.Clinic, CreatedDate = booked,
            CompletedDate = status == AppointmentStatus.Completed ? closed : null,
            Notes = status switch
            {
                AppointmentStatus.Cancelled => $"Cancelled: {Pick(["We are out of town that day.", "Feeling better, thank you.", "Something came up at work."])}",
                AppointmentStatus.Rejected => "Declined: I am away that day. Choose another time, and I'll see you then.",
                _ => null,
            },
            VetPayment = new VetPayment
            {
                PetOwner = patient.Owner, Vet = vet.Vet, Amount = vet.Vet.Fee, PaymentMethod = PaymentMethod.Wallet,
                PaymentDateTime = booked, TransactionId = TransactionId("VET"),
            },
        };
        patient.Owner.VetAppointments.Add(appointment);
        Settle(patient.Owner, appointment.VetPayment, refunded => LedgerText.VetVisit(patient.Pet.Name, vet.Vet.VetName, Local(at), refunded),
            booked, refundedAt: status.IsRefunded() ? closed : null);

        if (status == AppointmentStatus.Completed && Chance(0.6) && ReviewedAfter(closed) is { } reviewed)
        {
            appointment.VetReview = new VetReview { PetOwner = patient.Owner, Vet = vet.Vet, Rating = Stars(), ReviewDateTime = reviewed };
            if (!byVideo) // what people say is about the clinic, too
            {
                _vetReviews.Add((patient.Owner, patient.Pet, appointment.VetReview));
            }
        }

        return appointment;
    }

    private static void Record(Patient patient, VetOnDuty vet, VetAppointment visit, MedicalRecordType type, string finding, string advice) =>
        patient.Pet.MedicalRecords.Add(new MedicalRecord
        {
            PetOwner = patient.Owner, Vet = vet.Vet, RecordType = type, RecordDate = visit.CompletedDate!.Value,
            Diagnosis = finding, TreatmentDescription = advice,
        });

    // ------------------------------------------------------------------ labs

    private void Test(Patient patient, (string Test, string? Result)[] tests, DateOnly day, OpenLab? at = null, string? notes = null, DateTime? after = null)
    {
        var able = _labs.Where(l => !tests.Any(t => l.Demo.NotOffered.Contains(t.Test))).ToList();
        if (able.Count == 0)
        {
            return; // a small demo may have no lab that does X-rays
        }

        var lab = at ?? Pick(able);
        var when = AtLocal(day, _random.Next(9, 18), Pick([0, 30]));
        var hours = tests.Max(t => _tests[t.Test].TurnaroundTimeHours ?? 24);
        var (booked, status, closed) = Outcome(when, takes: TimeSpan.FromHours(hours), after);

        var appointment = new LabAppointment
        {
            Pet = patient.Pet, PetOwner = patient.Owner, Lab = lab.Lab, AppointmentDateTime = when, Status = status, Notes = notes,
            CreatedDate = booked, CompletedDate = status == AppointmentStatus.Completed ? closed : null,
        };
        foreach (var (name, result) in tests)
        {
            var test = _tests[name];
            var fee = lab.Demo.Prices.Where(p => p.Test == name).Select(p => (decimal?)p.Fee).FirstOrDefault() ?? test.TestFee;

            // Quick tests may be done while the visit still waits for a slow one.
            var ready = when.AddHours(test.TurnaroundTimeHours ?? 24);
            var known = status == AppointmentStatus.Completed || (status == AppointmentStatus.Confirmed && ready < _now);
            appointment.LabAppointmentTests.Add(new LabAppointmentTest
            {
                LabTest = test, Fee = Math.Round(fee * (1 - (lab.Lab.Discount / 100m)), 2),
                TestResult = known ? result ?? DemoCare.LabTests.Single(t => t.Name == name).Normal : null,
                ResultDate = known ? ready : null,
            });
        }

        appointment.LabPayment = new LabPayment
        {
            PetOwner = patient.Owner, Lab = lab.Lab, Amount = appointment.LabAppointmentTests.Sum(t => t.Fee),
            PaymentMethod = PaymentMethod.Wallet, PaymentDateTime = booked, TransactionId = TransactionId("LAB"),
        };
        patient.Owner.LabAppointments.Add(appointment);
        Settle(patient.Owner, appointment.LabPayment, refunded => LedgerText.LabTests(patient.Pet.Name, lab.Lab.LabName, refunded), booked,
            refundedAt: status.IsRefunded() ? closed : null);

        if (status == AppointmentStatus.Completed && Chance(0.5) && ReviewedAfter(closed) is { } reviewed)
        {
            appointment.LabReview = new LabReview { PetOwner = patient.Owner, Lab = lab.Lab, Rating = Stars(), ReviewDateTime = reviewed };
            _labReviews.Add((patient.Owner, patient.Pet, appointment.LabReview));
        }
    }

    // ------------------------------------------------------------------ medicines

    private void Order(PetOwner owner, string[] medicines, DateTime placed, Store? from = null)
    {
        // Whichever pharmacy has most of the list; what it doesn't have, the owner finds elsewhere.
        List<Inventory> OnShelf(Store s) => s.Inventories.Where(i => i.Quantity > 0 && medicines.Contains(i.Medicine.MedicineName)).ToList();
        var store = from ?? Shuffle(_stores).MaxBy(s => OnShelf(s).Count)!;
        var lines = OnShelf(store);
        if (lines.Count == 0 || placed > _now)
        {
            return;
        }

        var age = _now - placed;
        var status = age.TotalDays switch
        {
            > 4 => Chance(0.94) ? OrderStatus.Delivered : OrderStatus.Cancelled,
            > 2 => Pick([OrderStatus.Dispatched, OrderStatus.Delivered]),
            > 1 => Pick([OrderStatus.Confirmed, OrderStatus.Dispatched]),
            _ => Pick([OrderStatus.Pending, OrderStatus.Pending, OrderStatus.Confirmed]),
        };
        var delivered = status == OrderStatus.Delivered ? Earlier(placed.AddHours(_random.Next(16, 60)), _now) : (DateTime?)null;

        var order = new MedicineOrder
        {
            PetOwner = owner, Store = store, Status = status, OrderDateTime = placed, DeliveryAddress = owner.HomeAddress, DeliveredDate = delivered,
        };
        foreach (var line in lines)
        {
            order.MedicineOrderDetails.Add(new MedicineOrderDetail
            {
                Medicine = line.Medicine, Quantity = Chance(0.75) ? 1 : 2, UnitPrice = line.SellingPrice,
            });
        }

        order.TotalAmount = order.MedicineOrderDetails.Sum(d => d.Subtotal);
        order.StorePayment = new StorePayment
        {
            PetOwner = owner, Store = store, Amount = order.TotalAmount, PaymentMethod = PaymentMethod.Wallet,
            PaymentDateTime = placed, TransactionId = TransactionId("ORD"),
        };
        owner.MedicineOrders.Add(order);
        Settle(owner, order.StorePayment, refunded => LedgerText.Medicine(store.StoreName, refunded), placed,
            refundedAt: status == OrderStatus.Cancelled ? placed.AddHours(3) : null);

        if (delivered is { } received && Chance(0.4) && ReviewedAfter(received) is { } reviewed)
        {
            order.StoreReview = new StoreReview { PetOwner = owner, Store = store, Rating = Stars(), ReviewDateTime = reviewed };
            _storeReviews.Add((owner, owner.Pets.First(), order.StoreReview));
        }
    }

    // ------------------------------------------------------------------ today

    /// <summary>Whoever signs in as staff finds something to do: visits today, requests to answer and orders to pack.</summary>
    private void KeepStaffBusy()
    {
        foreach (var vet in _vets.Take(4))
        foreach (var daysAhead in new[] { -1, 0, 0, 0, 1, 2, 3, 5 })
        {
            // As far as possible: something else than the vet's other visits, that the pet hasn't been seen for, and a
            // pet without a visit coming up.
            var reasons = _patients.Select(p => p.Owner).Distinct().SelectMany(o => o.VetAppointments)
                .Where(a => a.Vet == vet.Vet && a.AppointmentDateTime > _now.AddDays(-2)).ToLookup(a => a.Reason);
            var (patient, story) = Shuffle(_patients)
                .SelectMany(p => DemoCare.Visits.Where(v => vet.Demo.Fields.Contains(v.Field) && Fits(v, p) && AgeFits(v, p, 0)).Select(v => (Patient: p, Story: v)))
                .Where(v => !v.Story.Urgent || daysAhead <= 1)
                .MinBy(v => (reasons[v.Story.Reason].Count() * 4) + (WasSeenFor(v.Patient, v.Story) ? 2 : 0) +
                    (v.Patient.Owner.VetAppointments.Any(a => a.Pet == v.Patient.Pet && a.Status.IsActive()) ? 1 : 0));
            Visit(patient, story, Today.AddDays(daysAhead), vet);
        }

        // Two requests each, at least, that nobody has answered yet.
        foreach (var vet in _vets.Take(4))
        {
            var ahead = _patients.Select(p => p.Owner).Distinct().SelectMany(o => o.VetAppointments).Where(a => a.Vet == vet.Vet && a.AppointmentDateTime > _now.AddDays(1));
            foreach (var visit in ahead.OrderByDescending(a => a.Status == AppointmentStatus.Pending).ThenByDescending(a => a.CreatedDate).Take(2))
            {
                visit.Status = AppointmentStatus.Pending;
            }
        }

        (string[] Tests, string Note)[] routine =
        [
            (["Complete blood count"], "Before an operation. No food since midnight."), (["Faecal examination"], "Sample from this morning."),
            (["Urinalysis"], "Sample in the fridge since 8:00."), (["Kidney function", "Complete blood count"], "Yearly check for an older pet."),
            (["Liver function"], "Before starting a new medicine."),
        ];
        foreach (var (lab, first) in _labs.Select((l, i) => (l, i)))
        foreach (var (daysAhead, i) in new[] { -1, 0, 0, 1, 2, 4 }.Select((d, i) => (d, i)))
        {
            var (tests, note) = routine[(first + i) % routine.Length]; // each lab starts elsewhere, so they differ
            var patient = Shuffle(_patients.Where(p => p.Demo.Species is "Dog" or "Cat")).MinBy(p => p.Owner.LabAppointments.Count(a => a.Status.IsActive()))!;
            Test(patient, tests.Select(t => (t, (string?)null)).ToArray(), Today.AddDays(daysAhead), lab, note);
        }

        (string Species, string[] Items)[] baskets =
        [
            ("Dog", ["Flea and tick spot-on, dogs", "Fenbendazole"]), ("Cat", ["Flea and tick spot-on, cats"]),
            ("Dog", ["Omega-3 fish oil", "Glucosamine and chondroitin"]), ("Bird", ["Bird multivitamin drops"]), ("Dog", ["Chlorhexidine shampoo", "Cetirizine"]),
        ];
        foreach (var store in _stores)
        foreach (var (species, items) in baskets)
        {
            var patient = Shuffle(_patients.Where(p => p.Demo.Species == species)).MinBy(p => p.Owner.MedicineOrders.Count(o => o.DeliveredDate is null))!;
            var placed = AtLocal(Today.AddDays(-_random.Next(0, 2)), _random.Next(9, 21), _random.Next(60));
            Order(patient.Owner, items, placed > _now ? placed.AddDays(-1) : placed, store); // under two days old: none delivered yet
        }
    }

    // ------------------------------------------------------------------ wallets

    private void Settle(PetOwner owner, IWalletPayment payment, Func<bool, string> text, DateTime paidAt, DateTime? refundedAt)
    {
        _wallets.Add(new WalletEvent(paidAt, owner, text(false), payment, IsRefund: false));
        if (refundedAt is { } at)
        {
            _wallets.Add(new WalletEvent(at, owner, text(true), payment, IsRefund: true));
        }
    }

    /// <summary>Replays each owner's payments and refunds in the order they happened, topping up whenever the balance would run out.</summary>
    private void SettleWallets(List<PetOwner> owners)
    {
        var byTransfer = LedgerText.TopUp("bank transfer");
        var byOwner = _wallets.ToLookup(e => e.Owner);

        foreach (var owner in owners)
        {
            var events = byOwner[owner].OrderBy(e => e.At).ToList();
            owner.TopUp(_random.Next(2, 6) * 5000, byTransfer, Earlier(owner.CreatedDate.AddHours(1), events.FirstOrDefault()?.At.AddMinutes(-30) ?? _now));

            foreach (var e in events)
            {
                if (e.IsRefund)
                {
                    owner.Refund(e.Payment, e.Reference, e.At);
                    continue;
                }

                if (!owner.CanAfford(e.Payment.Amount))
                {
                    var missing = e.Payment.Amount - owner.Wallet;
                    owner.TopUp((Math.Ceiling(missing / 5000m) * 5000m) + 5000m, byTransfer, e.At.AddMinutes(-10));
                }

                owner.Pay(e.Payment.Amount, e.Reference, e.At);
            }

            if (owner.Wallet < 6000)
            {
                owner.TopUp(10000, byTransfer, Later(events.LastOrDefault()?.At.AddMinutes(1) ?? owner.CreatedDate, _now.AddDays(-_random.Next(1, 4))));
            }
        }
    }

    // ------------------------------------------------------------------ user accounts

    private async Task CreateAccountsAsync(List<PetOwner> owners)
    {
        // BCrypt is deliberately slow; hash once and reuse for all demo accounts.
        var passwordHash = passwordHasher.HashPassword(_seed.DemoUserPassword!);
        var roleIds = await db.Roles.ToDictionaryAsync(r => r.Name, r => r.RoleId);

        ApplicationUser Account(string email, string fullName, string role)
        {
            var parts = fullName.Replace("Dr. ", "").Split(' ', 2);
            var user = new ApplicationUser
            {
                Email = email, PasswordHash = passwordHash, FirstName = parts[0], LastName = parts.ElementAtOrDefault(1) ?? "",
                EmailConfirmed = true, GdprConsentGiven = true, GdprConsentDate = _now,
                LastLoginDate = Chance(0.85) ? _now.AddMinutes(-_random.Next(20, 9000)) : null,
            };
            user.UserRoles.Add(new UserRole { RoleId = roleIds[role] });
            db.Users.Add(user);
            return user;
        }

        foreach (var owner in owners)
        {
            Account(owner.Email, owner.OwnerName, RoleNames.PetOwner).PetOwner = owner;
        }

        foreach (var (_, vet, _) in _vets)
        {
            Account(vet.Email!, vet.VetName, RoleNames.Vet).Vet = vet;
        }

        foreach (var (lab, i) in _labs.Select((l, i) => (l, i + 1)))
        {
            Account($"lab{i}@demo.olavet.local", lab.Demo.Technician, RoleNames.LabTechnician).Lab = lab.Lab;
        }

        foreach (var (store, i) in _stores.Select((s, i) => (s, i + 1)))
        {
            Account($"store{i}@demo.olavet.local", DemoPeople.Stores[i - 1].Manager, RoleNames.StoreManager).Store = store;
        }
    }

    // ------------------------------------------------------------------ helpers

    private List<VetOnDuty> VetsFor(DemoVisit story) => _vets.Where(v => v.Demo.Fields.Contains(story.Field)).ToList();

    private static bool Fits(DemoVisit story, Patient patient) =>
        story.Species == patient.Demo.Species && (story.Gender is null || story.Gender == patient.Demo.Gender);

    /// <summary>The same complaint, or a vaccination while the last one still counts.</summary>
    private static bool WasSeenFor(Patient patient, DemoVisit story) =>
        patient.Owner.VetAppointments.Any(a => a.Pet == patient.Pet && a.Reason == story.Reason && !a.Status.IsRefunded())
        || (story.Record == MedicalRecordType.Vaccination && patient.Pet.MedicalRecords.Any(m => m.RecordType == MedicalRecordType.Vaccination && m.Vet is not null));

    private static bool AgeFits(DemoVisit story, Patient patient, int daysAgo)
    {
        var age = patient.Demo.Age - (daysAgo / 365.25);
        return age > 0.3 && age >= story.MinAge && age <= story.MaxAge;
    }

    /// <summary>A free slot on the first day from <paramref name="day"/> on that has one, on the same side of now as the day itself.</summary>
    private DateTime? FreeSlot(VetOnDuty vet, DateOnly day)
    {
        var past = day < Today;
        for (var d = day; d < day.AddDays(14); d = d.AddDays(1))
        {
            var free = ClinicTime.VetSlots(vet.Vet.Availabilities, d, _zone)
                .Select(s => s.StartUtc)
                .Where(s => !vet.Booked.Contains(s) && (!past || s < _now))
                .ToList();
            if (free.Count > 0)
            {
                return Pick(free);
            }
        }

        return null;
    }

    /// <summary>
    /// When a visit was booked, how it stands now, and when that was decided. One that has just taken place may still
    /// be waiting for the vet or lab to close it, and a lab's until the results are in.
    /// </summary>
    /// <param name="takes">From the start until it can be closed.</param>
    /// <param name="after">What it follows from: nobody books a check-up before the visit it is for.</param>
    private (DateTime Booked, AppointmentStatus Status, DateTime Closed) Outcome(DateTime at, TimeSpan takes, DateTime? after)
    {
        var booked = Earlier(at, _now).AddMinutes(-_random.Next(180, 30_000)); // hours to three weeks ahead
        booked = Local(booked).Hour < 8 ? booked.AddHours(-9) : booked; // the evening before, not in the middle of the night
        booked = after is { } earliest ? Later(booked, earliest.AddMinutes(_random.Next(5, 60))) : booked;
        if (at > _now)
        {
            return (booked, at < _now.AddDays(1) || Chance(0.6) ? AppointmentStatus.Confirmed : AppointmentStatus.Pending, at);
        }

        var over = at + takes;
        if (over > _now || (at > _now.AddDays(-2) && Chance(0.3)))
        {
            return (booked, AppointmentStatus.Confirmed, at);
        }

        var status = _random.NextDouble() switch
        {
            < 0.06 => AppointmentStatus.Cancelled,
            < 0.09 => AppointmentStatus.Rejected,
            < 0.12 when takes < TimeSpan.FromHours(2) => AppointmentStatus.NoShow, // a vet's; labs just wait
            _ => AppointmentStatus.Completed,
        };
        return (booked, status, status.IsRefunded() ? booked + ((at - booked) / 2) : over);
    }

    /// <summary>When someone gets round to a review: within two days, awake. Null while that is still to come.</summary>
    private DateTime? ReviewedAfter(DateTime over)
    {
        var at = Awake(over.AddHours(_random.Next(2, 40)).AddMinutes(_random.Next(60)));
        return at < _now ? at : null;
    }

    private int Stars() => Pick([5, 5, 5, 4, 4, 3]);

    /// <summary>
    /// Most people leave stars. What was said in words goes to the latest reviews, which the pages show first, and each
    /// time to whoever said the least so far, or one busy household would do all the talking.
    /// </summary>
    private void LetOwnersTalk()
    {
        var said = new Dictionary<PetOwner, int>();
        void Hand<T>(IReadOnlyList<(PetOwner By, Pet Pet, T Review)> reviews, IReadOnlyList<(int Stars, string Text)> texts,
            Func<T, DateTime> at, Action<T, int, string> say)
        {
            var latest = reviews.OrderByDescending(r => at(r.Review)).Take(texts.Count * 2)
                .Select((r, i) => (r.By, r.Pet, r.Review, Place: i)).ToList();
            foreach (var (stars, text) in texts.Take(latest.Count))
            {
                var next = latest.OrderBy(r => said.GetValueOrDefault(r.By)).ThenBy(r => r.Place).First();
                latest.Remove(next);
                said[next.By] = said.GetValueOrDefault(next.By) + 1;
                say(next.Review, stars, text.Replace("{pet}", next.Pet.Name));
            }
        }

        Hand(_vetReviews, DemoCare.VetReviews, r => r.ReviewDateTime, (r, stars, text) => (r.Rating, r.Comments) = (stars, text));
        Hand(_labReviews, DemoCare.LabReviews, r => r.ReviewDateTime, (r, stars, text) => (r.Rating, r.Comments) = (stars, text));
        Hand(_storeReviews, DemoCare.StoreReviews, r => r.ReviewDateTime, (r, stars, text) => (r.Rating, r.Comments) = (stars, text));
    }

    /// <summary>The same moment, or the next morning when most people are asleep.</summary>
    private DateTime Awake(DateTime utc)
    {
        var local = Local(utc);
        return local.Hour is >= 9 and < 22
            ? utc
            : AtLocal(DateOnly.FromDateTime(local).AddDays(local.Hour < 9 ? 0 : 1), _random.Next(9, 12), _random.Next(60));
    }

    private DateTime AtLocal(DateOnly day, int hour, int minute = 0) => TimeZoneInfo.ConvertTimeToUtc(day.ToDateTime(new TimeOnly(hour, minute)), _zone);
    private DateTime Local(DateTime utc) => TimeZoneInfo.ConvertTimeFromUtc(utc, _zone);
    private static DateTime Earlier(DateTime a, DateTime b) => a < b ? a : b;
    private static DateTime Later(DateTime a, DateTime b) => a > b ? a : b;

    private bool Chance(double probability) => _random.NextDouble() < probability;
    private T Pick<T>(IReadOnlyList<T> items) => items[_random.Next(items.Count)];
    private T Pick<T>(T[] items) => items[_random.Next(items.Length)];
    private IEnumerable<T> Shuffle<T>(IEnumerable<T> items) => items.OrderBy(_ => _random.Next());

    private string TransactionId(string prefix)
    {
        var bytes = new byte[16];
        _random.NextBytes(bytes);
        return $"{prefix}-{new Guid(bytes):N}";
    }
}

internal static class AppointmentStatusExtensions
{
    /// <summary>The statuses that send the money back.</summary>
    public static bool IsRefunded(this AppointmentStatus status) => status is AppointmentStatus.Cancelled or AppointmentStatus.Rejected;
}
