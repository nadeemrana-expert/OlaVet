// =============================================
// File: OlaVet.DataSeeder/DemoPeople.cs
// Who is in the demo: vets, labs, pharmacies and households, written by hand so they hold together.
// All of them are made up. Phone numbers use blocks no network assigns, so nobody real gets a call.
// =============================================

using static System.DayOfWeek;

namespace OlaVet.DataSeeder;

/// <summary>Weekly hours that are the same on several days.</summary>
internal sealed record DemoHours(DayOfWeek[] Days, int From, int To);

/// <param name="Fields">Which <see cref="DemoVisit"/>s this vet sees.</param>
internal sealed record DemoVet(
    string Name, string Specialization, string[] Fields, string Clinic, int Fee, int Years, int SlotMinutes,
    DemoHours[] Hours, (string Degree, string Institute, int YearsAgo)[] Degrees, (string Name, string Description, int Fee)[] Services);

/// <param name="Prices">Tests with the lab's own fee; every other test is at the list price.</param>
internal sealed record DemoLab(
    string Name, string Specialization, string Address, int Discount, int WaitHours, int Years, string Technician,
    string[] NotOffered, (string Test, int Fee)[] Prices);

internal sealed record DemoStore(string Name, string Address, int YearsOpen, int Opens, int Closes, string Manager);

internal sealed record DemoPet(string Name, string Species, string Breed, string Gender, double Age, decimal Weight, string Color);

internal sealed record DemoHousehold(string Owner, string Gender, int Age, string Address, DemoPet[] Pets);

internal static class DemoPeople
{
    private static readonly DayOfWeek[] Weekdays = [Monday, Tuesday, Wednesday, Thursday, Friday];
    private const string Uvas = "University of Veterinary and Animal Sciences, Lahore";
    private const string Faisalabad = "University of Agriculture, Faisalabad";

    // The first four cover every species, so a small demo still has a vet for each pet.
    public static readonly DemoVet[] Vets =
    [
        new("Dr. Ayesha Khan", "General practice", ["General"], "Gulberg Pet Clinic, 14-B Main Boulevard, Gulberg III, Lahore", 2500, 14, 30,
            [new([Monday, Tuesday, Wednesday, Thursday, Friday, Saturday], 10, 14), new([Monday, Tuesday, Wednesday, Thursday], 17, 20)],
            [("Doctor of Veterinary Medicine (DVM)", Uvas, 15), ("MPhil, Clinical Medicine", Uvas, 12)],
            [("Check-up", "Full examination, weight and teeth", 2500), ("Vaccination", "Boosters and vaccination card", 1800), ("Microchip", "Fitting and registration", 3000)]),
        new("Dr. Bilal Ahmed", "Surgery", ["Surgery"], "DHA Animal Hospital, 21 Commercial Area, DHA Phase 5, Lahore", 4500, 18, 45,
            [new(Weekdays, 9, 15)],
            [("Doctor of Veterinary Medicine (DVM)", Faisalabad, 19), ("MS, Veterinary Surgery", Uvas, 16)],
            [("Surgical consultation", "Examination and a written plan", 4500), ("Spay or neuter", "Including pain relief and check-up", 14000), ("Soft tissue surgery", "Lumps, wounds and hernias", 25000)]),
        new("Dr. Sana Malik", "Dermatology", ["Skin"], "Model Town Skin & Ear Clinic, 8-C Block, Model Town, Lahore", 3000, 9, 30,
            [new([Monday, Wednesday, Friday], 12, 18), new([Saturday], 10, 14)],
            [("Doctor of Veterinary Medicine (DVM)", Uvas, 10), ("Certificate in Veterinary Dermatology", Uvas, 6)],
            [("Skin consultation", "Examination and skin sample", 3000), ("Allergy work-up", "Food trial and flea plan", 5500), ("Ear cleaning", "Under light sedation if needed", 2800)]),
        new("Dr. Hamza Qureshi", "Birds and small pets", ["Exotic"], "Feather & Fur, 112-G1 Market, Johar Town, Lahore", 2800, 11, 30,
            [new([Tuesday, Wednesday, Thursday, Friday, Saturday], 11, 17)],
            [("Doctor of Veterinary Medicine (DVM)", Uvas, 12), ("MPhil, Avian Medicine", Faisalabad, 9)],
            [("Bird check-up", "Weight, beak, nails and droppings", 2800), ("Beak and nail trim", "For birds and rabbits", 1200), ("Rabbit dental", "Back teeth, under sedation", 6500)]),
        new("Dr. Fatima Raza", "Cats", ["Cats"], "The Cat Clinic, 5 Street 12, DHA Phase 2, Lahore", 2700, 7, 30,
            [new([Monday, Tuesday, Thursday, Friday], 11, 16), new([Sunday], 12, 16)],
            [("Doctor of Veterinary Medicine (DVM)", Uvas, 8), ("Certificate in Feline Medicine", "Distance learning, UK", 4)],
            [("Cat check-up", "In a clinic without dogs", 2700), ("Vaccination", "Cat flu, enteritis and rabies", 1900), ("Senior cat screen", "Blood pressure, kidneys and thyroid", 6800)]),
        new("Dr. Zainab Iqbal", "Internal medicine", ["Internal", "Heart"], "Garden Town Veterinary Centre, 40 Aibak Block, Garden Town, Lahore", 3800, 16, 40,
            [new([Monday, Tuesday, Wednesday, Thursday], 14, 20)],
            [("Doctor of Veterinary Medicine (DVM)", Faisalabad, 17), ("PhD, Internal Medicine", Uvas, 10)],
            [("Specialist consultation", "Bring earlier reports with you", 3800), ("Diabetes clinic", "Glucose curve and diet plan", 5200), ("Follow-up", "Within four weeks", 2200)]),
        new("Dr. Omar Sheikh", "Dentistry", ["Teeth"], "Cavalry Pet Dental, 3 Commercial Lane, Cavalry Ground, Lahore", 3200, 12, 45,
            [new([Monday, Wednesday, Thursday, Saturday], 10, 16)],
            [("Doctor of Veterinary Medicine (DVM)", Uvas, 13), ("Diploma in Veterinary Dentistry", Uvas, 7)],
            [("Dental check", "Examination and a cleaning plan", 3200), ("Scale and polish", "Under anaesthetic", 12000), ("Tooth removal", "Per tooth, with pain relief", 4500)]),
        new("Dr. Saad Butt", "Orthopaedics", ["Bones"], "Bahria Animal Orthopaedics, Sector C, Bahria Town, Lahore", 4200, 13, 45,
            [new([Tuesday, Wednesday, Thursday], 10, 17), new([Saturday], 10, 13)],
            [("Doctor of Veterinary Medicine (DVM)", Uvas, 14), ("MS, Veterinary Surgery", Faisalabad, 11)],
            [("Lameness examination", "Including gait video", 4200), ("Fracture repair", "Plates or pins, after X-ray", 45000), ("Joint injection", "For arthritis", 6000)]),
        new("Dr. Mariam Aslam", "Behaviour", ["Behaviour"], "Calm Companions, 77-D2, Wapda Town, Lahore", 2600, 6, 60,
            [new([Monday, Wednesday, Friday], 15, 20)],
            [("Doctor of Veterinary Medicine (DVM)", Uvas, 7), ("Certificate in Animal Behaviour", "Distance learning, UK", 3)],
            [("Behaviour consultation", "An hour, by video or at the clinic", 2600), ("Puppy basics", "Four sessions", 8000), ("Follow-up call", "20 minutes, by video", 1200)]),
        new("Dr. Kamran Yousaf", "Cardiology", ["Heart"], "Shadman Pet Heart Clinic, 19 Shadman II, Lahore", 5000, 20, 45,
            [new([Tuesday, Thursday], 10, 16)],
            [("Doctor of Veterinary Medicine (DVM)", Faisalabad, 21), ("PhD, Veterinary Cardiology", Uvas, 13)],
            [("Heart consultation", "With ECG", 5000), ("Echocardiogram", "Ultrasound of the heart", 9500), ("Blood pressure check", "Ten minutes, no fee for heart patients", 1000)]),
        new("Dr. Hira Javed", "Eye care", ["Eyes"], "Clear Sight Vets, 55-A Faisal Town, Lahore", 3400, 8, 30,
            [new([Monday, Tuesday, Friday], 11, 17)],
            [("Doctor of Veterinary Medicine (DVM)", Uvas, 9), ("Certificate in Veterinary Ophthalmology", Uvas, 5)],
            [("Eye examination", "Pressure, tear test and stain", 3400), ("Follow-up", "Within three weeks", 1700)]),
        new("Dr. Danish Farooq", "General practice", ["General"], "Valencia Vets, 12 Main Boulevard, Valencia Town, Lahore", 1500, 3, 20,
            [new(Weekdays, 16, 21), new([Sunday], 10, 14)],
            [("Doctor of Veterinary Medicine (DVM)", Uvas, 4)],
            [("Check-up", "Evenings and Sundays", 1500), ("Vaccination", "Boosters and vaccination card", 1400), ("Travel certificate", "Fit-to-fly examination and papers", 2500)]),
    ];

    public static readonly DemoLab[] Labs =
    [
        new("Gulberg Vet Diagnostics", "Blood tests and pathology", "31 Main Boulevard, Gulberg III, Lahore", 10, 2, 12, "Nadia Rehman", [], []),
        new("DHA Animal Diagnostics", "X-ray, ultrasound and blood tests", "9 Y Block Commercial, DHA Phase 3, Lahore", 0, 1, 8, "Tariq Mehmood",
            ["Culture and sensitivity", "Thyroid panel (T4)", "Needle sample (cytology)"], [("Chest X-ray", 4500), ("Limb X-ray", 3600), ("Abdominal ultrasound", 5500)]),
        new("Johar Town Pet Lab", "General diagnostics", "204-R1, Johar Town, Lahore", 5, 3, 5, "Farah Naveed",
            ["Chest X-ray", "Limb X-ray", "Abdominal ultrasound"], [("Complete blood count", 2200)]),
        new("Model Town Veterinary Laboratory", "Microbiology and biochemistry", "17 Link Road, Model Town, Lahore", 15, 4, 18, "Rashid Karim",
            ["Limb X-ray"], []),
    ];

    public static readonly DemoStore[] Stores =
    [
        new("Paws & Care Pharmacy", "22 MM Alam Road, Gulberg III, Lahore", 12, 9, 22, "Shazia Pervez"),
        new("Cantt Pet Pharmacy", "5 Tufail Road, Lahore Cantt", 17, 8, 20, "Naveed Alam"),
        new("Johar Vet Store", "Shop 14, G1 Market, Johar Town, Lahore", 7, 10, 23, "Uzma Shafiq"),
        new("Model Town Animal Chemist", "C Block Market, Model Town, Lahore", 25, 9, 21, "Arif Hussain"),
    ];

    // The first eight households have a dog, a cat, a bird and a rabbit between them.
    public static readonly DemoHousehold[] Households =
    [
        new("Mahnoor Khan", "Female", 35, "House 42, Street 7, Block L, Gulberg III, Lahore",
            [new("Bruno", "Dog", "German Shepherd", "Male", 4.6, 34.5m, "Black and tan"), new("Mano", "Cat", "Persian", "Female", 2.8, 4.1m, "White")]),
        new("Ahmed Raza", "Male", 41, "House 118, Street 9, DHA Phase 5, Lahore", [new("Simba", "Dog", "Golden Retriever", "Male", 8.2, 31.0m, "Golden")]),
        new("Hira Siddiqui", "Female", 30, "Flat 6, Askari Apartments, Lahore Cantt", [new("Luna", "Cat", "British Shorthair", "Female", 1.1, 3.9m, "Grey")]),
        new("Bilal Chaudhry", "Male", 47, "House 9, Block C, Johar Town, Lahore",
            [new("Mithu", "Bird", "Ring-necked parakeet", "Male", 5.0, 0.12m, "Green"), new("Coco", "Rabbit", "Dutch", "Female", 2.2, 2.1m, "Black and white")]),
        new("Zara Hussain", "Female", 38, "House 301, Street 22, DHA Phase 6, Lahore",
            [new("Max", "Dog", "Labrador Retriever", "Male", 9.4, 33.8m, "Yellow"), new("Kitty", "Cat", "Domestic Shorthair", "Female", 11.3, 4.4m, "Tabby")]),
        new("Omar Farooq", "Male", 33, "House 77, Block B, Model Town, Lahore", [new("Rocky", "Dog", "Rottweiler", "Male", 3.1, 44.0m, "Black and tan")]),
        new("Sana Iqbal", "Female", 43, "House 15, Street 3, Garden Town, Lahore",
            [new("Snowy", "Rabbit", "Netherland Dwarf", "Female", 1.5, 1.1m, "White"), new("Oreo", "Cat", "Domestic Shorthair", "Male", 4.9, 5.2m, "Black and white")]),
        new("Faisal Mahmood", "Male", 55, "House 6, Canal View, Lahore", [new("Sheru", "Dog", "Pakistani Mastiff", "Male", 6.0, 58.0m, "White")]),
        new("Ayesha Tariq", "Female", 27, "Flat 12, Eden Heights, Jail Road, Lahore", [new("Bella", "Dog", "Pomeranian", "Female", 1.4, 2.9m, "Cream")]),
        new("Hamza Aslam", "Male", 36, "House 210, Block F, Johar Town, Lahore", [new("Leo", "Cat", "Maine Coon", "Male", 3.3, 7.1m, "Brown tabby")]),
        new("Nida Malik", "Female", 40, "House 54, Street 11, Cavalry Ground, Lahore",
            [new("Pepper", "Dog", "Cocker Spaniel", "Female", 7.8, 13.2m, "Black"), new("Ginger", "Cat", "Domestic Shorthair", "Male", 6.1, 5.0m, "Orange")]),
        new("Imran Butt", "Male", 58, "House 3, Shadman I, Lahore", [new("Raja", "Dog", "Boxer", "Male", 10.2, 29.5m, "Fawn")]),
        new("Rabia Anwar", "Female", 32, "House 88, Block D, Faisal Town, Lahore", [new("Chikoo", "Bird", "Cockatiel", "Male", 2.0, 0.09m, "Grey and yellow")]),
        new("Saad Qureshi", "Male", 37, "House 19, Street 5, DHA Phase 2, Lahore", [new("Tiger", "Cat", "Bengal", "Male", 2.4, 5.6m, "Spotted brown")]),
        new("Fatima Sheikh", "Female", 45, "House 130, Sector B, Bahria Town, Lahore",
            [new("Daisy", "Dog", "Shih Tzu", "Female", 5.5, 6.4m, "White and gold"), new("Milo", "Dog", "Beagle", "Male", 2.1, 11.8m, "Tricolour")]),
        new("Kashif Rehman", "Male", 49, "House 27, Block E, Wapda Town, Lahore", [new("Zoro", "Dog", "Doberman", "Male", 4.0, 36.9m, "Black and rust")]),
        new("Laiba Noor", "Female", 25, "Flat 3, Sui Gas Society, Lahore", [new("Bubbles", "Rabbit", "Lionhead", "Female", 0.9, 1.6m, "Grey")]),
        new("Adeel Akhtar", "Male", 39, "House 66, Street 14, DHA Phase 4, Lahore", [new("Shadow", "Cat", "Russian Blue", "Male", 8.7, 5.3m, "Blue grey")]),
        new("Maria Yousaf", "Female", 34, "House 8, Lake City, Lahore", [new("Biscuit", "Dog", "Labrador Retriever", "Female", 0.8, 19.5m, "Chocolate")]),
        new("Usama Javed", "Male", 31, "House 145, Block H, Valencia Town, Lahore", [new("Rio", "Bird", "Sun conure", "Male", 3.2, 0.11m, "Orange and yellow")]),
        new("Sadia Karim", "Female", 52, "House 21, Block A, Model Town, Lahore", [new("Misty", "Cat", "Persian", "Female", 12.6, 3.6m, "Cream")]),
        new("Junaid Bhatti", "Male", 42, "House 90, Allama Iqbal Town, Lahore", [new("Jackie", "Dog", "Dachshund", "Male", 8.9, 9.7m, "Red")]),
        new("Amna Zafar", "Female", 28, "House 33, Street 2, Paragon City, Lahore",
            [new("Peanut", "Rabbit", "Mini Lop", "Male", 3.0, 2.3m, "Fawn"), new("Cleo", "Cat", "Siamese", "Female", 2.9, 3.8m, "Seal point")]),
        new("Tariq Mirza", "Male", 63, "House 12, Upper Mall, Lahore", [new("Moti", "Dog", "Mixed breed", "Male", 11.0, 18.4m, "Brown")]),
        new("Iqra Saleem", "Female", 29, "Flat 21, Askari 11, Lahore", [new("Casper", "Cat", "Turkish Angora", "Male", 1.7, 4.3m, "White")]),
        new("Waqar Ali", "Male", 44, "House 5, Farm Road, Raiwind, Lahore", [new("Duke", "Dog", "Great Dane", "Male", 5.2, 61.0m, "Harlequin")]),
        new("Mehwish Abbasi", "Female", 36, "House 71, Block G, Johar Town, Lahore", [new("Toffee", "Dog", "Cocker Spaniel", "Female", 3.6, 12.1m, "Golden")]),
        new("Haris Naqvi", "Male", 38, "House 40, Street 6, DHA Phase 3, Lahore",
            [new("Smokey", "Cat", "Domestic Longhair", "Male", 9.9, 5.8m, "Smoke grey"), new("Echo", "Bird", "African grey parrot", "Female", 14.0, 0.45m, "Grey")]),
        new("Komal Riaz", "Female", 33, "House 17, Sector D, Bahria Town, Lahore", [new("Honey", "Dog", "Golden Retriever", "Female", 1.9, 27.3m, "Light golden")]),
        new("Zain Cheema", "Male", 26, "House 62, Block K, Gulberg II, Lahore", [new("Rex", "Dog", "Siberian Husky", "Male", 2.7, 25.6m, "Grey and white")]),
        new("Sidra Hameed", "Female", 41, "House 29, Sabzazar, Lahore", [new("Kiwi", "Bird", "Budgerigar", "Female", 1.2, 0.04m, "Green and yellow")]),
        new("Fahad Latif", "Male", 48, "House 104, Street 18, DHA Phase 8, Lahore", [new("Sultan", "Dog", "German Shepherd", "Male", 7.3, 37.7m, "Sable")]),
        new("Noor Jamil", "Female", 30, "House 11, Block J, Model Town, Lahore", [new("Nala", "Cat", "Ragdoll", "Female", 4.4, 5.1m, "Blue point")]),
        new("Rehan Gill", "Male", 35, "House 83, Block R, Johar Town, Lahore", [new("Buddy", "Dog", "Jack Russell Terrier", "Male", 6.6, 7.2m, "White and tan")]),
        new("Bushra Nawaz", "Female", 57, "House 7, Muslim Town, Lahore", [new("Billu", "Cat", "Domestic Shorthair", "Male", 13.1, 4.0m, "Ginger and white")]),
        new("Asad Dar", "Male", 40, "House 48, Street 10, Cavalry Ground, Lahore", [new("Bolt", "Dog", "Pointer", "Male", 3.9, 24.0m, "Liver and white")]),
        new("Huma Wahid", "Female", 37, "House 16, Block B, Faisal Town, Lahore", [new("Pari", "Cat", "Himalayan", "Female", 5.7, 4.2m, "Cream")]),
        new("Danyal Khalid", "Male", 32, "House 95, Wapda Town, Lahore", [new("Thumper", "Rabbit", "New Zealand White", "Male", 2.6, 3.8m, "White")]),
        new("Anum Rashid", "Female", 34, "House 58, Street 4, DHA Phase 1, Lahore",
            [new("Lucy", "Dog", "Maltese", "Female", 9.1, 3.4m, "White"), new("Sunny", "Bird", "Canary", "Male", 2.3, 0.02m, "Yellow")]),
        new("Shahid Nazir", "Male", 54, "House 2, Barki Road, Lahore", [new("Zeus", "Dog", "Cane Corso", "Male", 4.3, 46.5m, "Grey")]),
    ];
}
