// =============================================
// File: OlaVet.DataSeeder/DemoDictionaries.cs
// Local (Pakistan / Lahore) vocabulary for realistic demo data.
// Carried over from the original SQL Server seeder.
// =============================================

namespace OlaVet.DataSeeder;

internal static class DemoDictionaries
{
    public static readonly string[] PakistaniMaleFirstNames =
    [
        "Muhammad", "Ahmed", "Ali", "Hassan", "Usman", "Omar", "Bilal", "Hamza", "Abdullah", "Zain", "Arslan",
        "Faisal", "Kamran", "Shahid", "Imran", "Asad", "Fahad", "Waqar", "Tariq", "Saad", "Junaid", "Rizwan",
        "Adnan", "Farhan", "Umer", "Haider", "Salman", "Naveed", "Rashid", "Zahid", "Aqeel", "Rehan", "Haris",
        "Danish", "Talha", "Waleed", "Yasir", "Shehzad", "Muneeb", "Usama",
    ];

    public static readonly string[] PakistaniFemaleFirstNames =
    [
        "Fatima", "Ayesha", "Zainab", "Maryam", "Khadija", "Amina", "Sara", "Hira", "Alina", "Laiba",
        "Mahnoor", "Anum", "Sana", "Maria", "Rabia", "Nida", "Fiza", "Hina", "Noor", "Zara", "Areeba",
        "Saima", "Farah", "Sundus", "Nimra", "Iqra", "Bushra", "Komal", "Sidra", "Mehwish", "Sadia", "Nazia",
        "Rubina", "Shabana", "Samina", "Fouzia", "Amna", "Arooj", "Hafsa", "Samra",
    ];

    public static readonly string[] PakistaniLastNames =
    [
        "Khan", "Ali", "Ahmed", "Hassan", "Hussain", "Shah", "Malik", "Akhtar", "Butt", "Chaudhry", "Raza",
        "Aziz", "Iqbal", "Siddiqui", "Ansari", "Sheikh", "Mirza", "Abbasi", "Qureshi", "Rizvi", "Naqvi",
        "Haider", "Javed", "Aslam", "Rasheed", "Mahmood", "Saeed", "Farooq", "Jameel", "Karim", "Rahman",
        "Saleem", "Tariq", "Waheed", "Yousuf", "Zafar", "Bhatti", "Cheema", "Gondal", "Jutt",
    ];

    public static readonly string[] LahoreLocalities =
    [
        "Gulberg I", "Gulberg II", "Gulberg III", "DHA Phase 1", "DHA Phase 2", "DHA Phase 3", "DHA Phase 4",
        "DHA Phase 5", "DHA Phase 6", "DHA Phase 7", "DHA Phase 8", "Model Town", "Johar Town", "Wapda Town",
        "Bahria Town", "Cavalry Ground", "Cantt", "Garden Town", "Faisal Town", "Allama Iqbal Town",
        "Township", "Raiwind Road", "Multan Road", "Canal Road", "MM Alam Road", "Liberty Market", "Anarkali",
        "Mall Road", "Shadman", "Jail Road", "Thokar Niaz Baig", "Valencia Town", "Lake City", "Paragon City",
        "Eden City", "Sui Gas Society", "Muslim Town", "Samanabad", "Mughalpura", "Shalimar Town",
        "Green Town", "Sabzazar", "Mustafa Town", "Iqbal Town", "Wahdat Colony", "Township",
        "Chungi Amar Sidhu", "Harbanspura", "Shahdara", "Badami Bagh", "Data Darbar", "Lakshmi Chowk",
    ];

    public static readonly string[] StreetNames =
    [
        "Main Boulevard", "Canal Bank Road", "Ferozepur Road", "Jail Road", "Mall Road", "Shahrah-e-Faisal",
        "Shahrah-e-Quaid-e-Azam", "Walton Road", "Raiwind Road", "Multan Road", "GT Road", "Davis Road",
        "The Mall", "Upper Mall", "Lower Mall", "Empress Road", "College Road", "University Road",
        "Circular Road", "Link Road", "Service Road",
    ];

    public static readonly string[] VetSpecializations =
    [
        "Small Animal Surgery", "Large Animal Surgery", "Internal Medicine", "Emergency Medicine",
        "Exotic Animals", "Avian Medicine", "Equine Medicine", "Dentistry", "Orthopedics", "Dermatology",
        "Cardiology", "Neurology", "Oncology", "Ophthalmology", "Radiology", "Behavior Medicine", "Nutrition",
        "Anesthesiology", "Critical Care", "Preventive Medicine", "Reproduction", "Sports Medicine",
        "Wildlife Medicine", "Zoo Medicine", "Laboratory Animal Medicine",
    ];

    public static readonly string[] VetEducationQualifications =
    [
        "DVM - Doctor of Veterinary Medicine", "MS in Veterinary Surgery", "MS in Veterinary Medicine",
        "PhD in Veterinary Sciences", "Diploma in Veterinary Anesthesia",
        "Certificate in Small Animal Surgery", "Certificate in Emergency and Critical Care",
        "Fellowship in Exotic Animal Medicine", "Advanced Certificate in Veterinary Dentistry",
        "Postgraduate Diploma in Veterinary Radiology", "MS in Veterinary Pathology",
        "Certificate in Veterinary Cardiology", "Diploma in Veterinary Dermatology",
        "Advanced Training in Veterinary Ophthalmology", "Certificate in Wildlife Medicine",
    ];

    public static readonly string[] VetEducationInstitutes =
    [
        "University of Veterinary and Animal Sciences, Lahore", "University of Agriculture, Faisalabad",
        "PMAS-Arid Agriculture University, Rawalpindi", "Sindh Agriculture University, Tandojam",
        "Royal Veterinary College, London, UK", "Cornell University College of Veterinary Medicine, USA",
        "University of California, Davis, USA", "University of Edinburgh, UK",
        "Utrecht University, Netherlands", "University of Sydney, Australia", "Murdoch University, Australia",
        "Massey University, New Zealand", "University of Glasgow, UK", "Ohio State University, USA",
        "Colorado State University, USA",
    ];

    public static readonly string[] VetServices =
    [
        "General Health Checkup", "Vaccination", "Deworming", "Dental Cleaning", "Surgical Procedures",
        "Emergency Surgery", "Spaying/Neutering", "Tumor Removal", "Wound Treatment", "Fracture Treatment",
        "X-Ray Imaging", "Ultrasound Examination", "Blood Tests", "Skin Treatment", "Ear Treatment",
        "Eye Treatment", "Dietary Consultation", "Behavioral Consultation", "Grooming Consultation",
        "Microchipping", "Health Certificates", "Euthanasia", "Post-operative Care", "Physiotherapy",
        "Acupuncture", "Laser Therapy", "Chronic Disease Management",
    ];

    public static readonly string[] DogBreeds =
    [
        "German Shepherd", "Labrador Retriever", "Golden Retriever", "Bulldog", "Beagle", "Poodle",
        "Rottweiler", "Siberian Husky", "Dachshund", "Doberman Pinscher", "Boxer", "Great Dane", "Shih Tzu",
        "Chihuahua", "Pug", "Cocker Spaniel", "Pomeranian", "Maltese", "Yorkshire Terrier", "Dalmatian",
        "Basset Hound", "Border Collie", "Australian Shepherd", "Bichon Frise", "Bull Terrier",
        "Cavalier King Charles", "Chow Chow", "English Springer", "French Bulldog", "Havanese", "Mastiff",
        "Miniature Schnauzer", "Newfoundland", "Papillon", "Pembroke Welsh Corgi", "Pointer", "Saint Bernard",
        "Samoyed", "Shar Pei", "Staffordshire Bull Terrier", "Vizsla", "Weimaraner", "West Highland White",
        "Whippet", "Afghan Hound", "Airedale Terrier", "Akita", "Alaskan Malamute",
    ];

    public static readonly string[] CatBreeds =
    [
        "Persian", "Siamese", "Maine Coon", "British Shorthair", "Ragdoll", "Bengal", "Sphynx",
        "Scottish Fold", "Himalayan", "Domestic Shorthair", "Abyssinian", "American Shorthair", "Birman",
        "Burmese", "Exotic Shorthair", "Norwegian Forest", "Oriental", "Russian Blue", "Siberian",
        "Turkish Angora", "Tonkinese", "Manx", "Devon Rex", "Cornish Rex", "Chartreux", "Egyptian Mau",
        "Havana Brown", "Japanese Bobtail", "Korat", "LaPerm",
    ];

    public static readonly string[] BirdTypes =
    [
        "Budgerigar", "Cockatiel", "African Grey Parrot", "Macaw", "Cockatoo", "Lovebird", "Canary", "Finch",
        "Parakeet", "Conure", "Amazon Parrot", "Eclectus", "Quaker Parrot", "Rosella", "Lorikeet", "Dove",
        "Pigeon",
    ];

    public static readonly string[] OtherPetSpecies =
    [
        "Rabbit", "Guinea Pig", "Hamster", "Ferret", "Chinchilla", "Gerbil", "Hedgehog", "Sugar Glider",
        "Turtle", "Tortoise", "Iguana", "Bearded Dragon", "Snake", "Fish",
    ];

    public static readonly string[] PetColors =
    [
        "Black", "White", "Brown", "Golden", "Gray", "Cream", "Tan", "Brindle", "Spotted", "Striped",
        "Tri-color", "Bi-color", "Orange", "Blue", "Red", "Fawn", "Sable", "Merle", "Chocolate",
    ];

    public static readonly string[] AppointmentReasons =
    [
        "Routine health checkup", "Annual vaccination", "Booster vaccination", "Skin rash or irritation",
        "Ear infection", "Eye discharge", "Digestive issues", "Loss of appetite", "Vomiting", "Diarrhea",
        "Coughing", "Sneezing", "Limping or lameness", "Injury from fall", "Fight wound", "Dental problems",
        "Bad breath", "Weight loss", "Weight gain", "Lethargy", "Excessive drinking", "Frequent urination",
        "Hair loss", "Scratching excessively", "Behavioral issues", "Aggression problems", "Anxiety symptoms",
        "Follow-up examination", "Post-surgery checkup", "Pregnancy checkup", "Pre-breeding consultation",
        "Nail trimming", "Ear cleaning", "Anal gland expression", "Health certificate", "Travel certificate",
        "Microchipping", "Deworming", "Flea treatment", "Tick removal", "Emergency consultation",
    ];

    public static readonly string[] Diagnoses =
    [
        "Healthy - Routine checkup completed", "Skin allergy - Environmental triggers",
        "Bacterial ear infection", "Conjunctivitis", "Gastroenteritis", "Dietary indiscretion",
        "Viral upper respiratory infection", "Dental tartar buildup", "Gingivitis", "Periodontal disease",
        "Soft tissue injury", "Arthritis - Early stage", "Hip dysplasia", "Luxating patella", "Dermatitis",
        "Flea allergy dermatitis", "Hot spots", "Urinary tract infection", "Bladder stones",
        "Kidney disease - Chronic", "Liver dysfunction", "Diabetes mellitus", "Hypothyroidism",
        "Hyperthyroidism", "Obesity", "Malnutrition", "Intestinal parasites", "Heartworm positive",
        "Pancreatitis", "Inflammatory bowel disease", "Foreign body ingestion", "Toxicity", "Kennel cough",
        "Parvovirus", "Distemper", "Rabies vaccination given", "Pregnancy confirmed", "False pregnancy",
        "Pyometra", "Mammary tumor", "Lipoma", "Mast cell tumor", "Anxiety disorder", "Separation anxiety",
    ];

    public static readonly string[] Treatments =
    [
        "Prescribed antibiotics for 7 days", "Prescribed anti-inflammatory medication",
        "Applied topical ointment", "Administered vaccination - DHPP", "Administered rabies vaccine",
        "Administered flea and tick prevention", "Performed dental cleaning under anesthesia",
        "Extracted damaged tooth", "Applied wound dressing", "Prescribed pain medication",
        "Recommended dietary changes - Low fat diet", "Recommended weight loss program",
        "Prescribed insulin therapy", "Prescribed thyroid medication", "Prescribed antihistamines",
        "Administered IV fluids", "Prescribed ear drops for 10 days", "Prescribed eye drops",
        "Prescribed deworming medication", "Performed blood tests - Results pending",
        "Performed X-ray - No fractures found", "Performed ultrasound examination",
        "Recommended follow-up in 2 weeks", "Recommended specialist consultation",
        "Applied bandage - Change in 3 days", "Prescribed joint supplements", "Recommended physiotherapy",
        "Administered subcutaneous fluids", "Expressed anal glands", "Trimmed nails", "Cleaned ears",
        "Applied flea treatment", "Microchipped pet", "Neutered/Spayed pet",
        "Provided nutritional counseling", "Prescribed probiotic supplements",
        "Recommended behavioral training", "Prescribed calming medication",
    ];

    public static readonly string[] MedicineNames =
    [
        "Amoxicillin", "Cephalexin", "Enrofloxacin", "Metronidazole", "Doxycycline", "Carprofen", "Meloxicam",
        "Gabapentin", "Tramadol", "Prednisolone", "Dexamethasone", "Furosemide", "Enalapril", "Pimobendan",
        "Digoxin", "Ivermectin", "Fenbendazole", "Praziquantel", "Fipronil", "Selamectin", "Levothyroxine",
        "Insulin", "Methimazole", "Amlodipine", "Atenolol", "Famotidine", "Omeprazole", "Metoclopramide",
        "Cerenia", "Ondansetron", "Diphenhydramine", "Cetirizine", "Hydroxyzine", "Fluconazole",
        "Ketoconazole",
    ];

    public static readonly string[] Manufacturers =
    [
        "Zoetis", "Merck Animal Health", "Elanco", "Boehringer Ingelheim", "Virbac", "Ceva Santé Animale",
        "Vetoquinol", "Dechra Pharmaceuticals", "Norbrook", "Bayer Animal Health", "Merial", "Intervet",
        "Pfizer Animal Health", "Novartis Animal Health", "Bimeda", "Jurox", "Chanelle Pharma", "Dermcare",
    ];

    public static readonly string[] ReviewComments =
    [
        "Excellent service! Very professional and caring.",
        "Dr. was extremely knowledgeable and gentle with my pet.",
        "Great experience overall. Highly recommend!", "Very satisfied with the treatment provided.",
        "The vet took time to explain everything clearly.", "Professional staff and clean facility.",
        "My pet felt comfortable throughout the visit.", "Quick service without compromising quality.",
        "Fair pricing for the quality of care received.", "Will definitely return for future visits.",
        "Could improve on wait times, but good service.", "Thorough examination and detailed explanation.",
        "Emergency care was handled very well.", "Follow-up care was excellent.",
        "Impressed with the diagnostic facilities.", "Good bedside manner with anxious pets.",
        "Reasonable fees compared to other clinics.", "Easy appointment booking process.",
        "Convenient location and parking.", "Staff was friendly and helpful.",
    ];
}
