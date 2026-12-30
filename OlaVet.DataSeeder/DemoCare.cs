// =============================================
// File: OlaVet.DataSeeder/DemoCare.cs
// What happens in the demo: the medicines and tests on offer, and the visits, each a small story in which the
// complaint, the finding, the tests and the medicines belong together.
// =============================================

using OlaVet.Domain.Enums;

namespace OlaVet.DataSeeder;

/// <param name="Type">A medicine type from the reference data.</param>
internal sealed record DemoMedicine(string Name, int? Mg, string Type, int Price, string Maker, bool Prescription, string Description);

internal sealed record DemoTest(string Name, string Type, int Fee, int Hours, string Description, string Normal);

/// <summary>What a vet finds and does about it, with the lab tests they ask for and what the owner buys afterwards.</summary>
/// <param name="Field">Which vets see it (<see cref="DemoVet.Fields"/>).</param>
/// <param name="Reason">In the owner's words.</param>
internal sealed record DemoVisit(string Species, string Field, string Reason, string Finding, string Advice)
{
    public MedicalRecordType Record { get; init; } = MedicalRecordType.Report;

    /// <summary>The follow-up visit.</summary>
    public (string Reason, string Finding, string Advice, int DaysLater)? Again { get; init; }

    /// <summary>Lab tests with their results; null is the test's normal result.</summary>
    public (string Test, string? Result)[] Tests { get; init; } = [];

    public string[] Medicines { get; init; } = [];

    /// <summary>The medicines are for good, so they are ordered again every month.</summary>
    public bool Monthly { get; init; }

    /// <summary>Nobody waits a week with this: it is booked for today or tomorrow.</summary>
    public bool Urgent { get; init; }

    public bool ByVideo { get; init; }
    public string? Gender { get; init; }
    public double MinAge { get; init; }
    public double MaxAge { get; init; } = 99;
}

internal static class DemoCare
{
    private const string Ravi = "Ravi Pharma";
    private const string Chenab = "Chenab Animal Health";
    private const string Indus = "Indus Vet Care";

    public static readonly DemoMedicine[] Medicines =
    [
        new("Amoxicillin", 250, "Capsule", 320, Ravi, true, "Antibiotic. Pack of 14."),
        new("Amoxicillin-clavulanate", 250, "Tablet", 680, Ravi, true, "Antibiotic for wounds and dental infections. Pack of 14."),
        new("Cephalexin", 500, "Capsule", 540, Ravi, true, "Antibiotic for skin infections. Pack of 14."),
        new("Enrofloxacin", 50, "Tablet", 450, Chenab, true, "Antibiotic. Not for growing animals. Pack of 10."),
        new("Doxycycline", 100, "Tablet", 380, Chenab, true, "Antibiotic for tick fever and cat flu. Give with food. Pack of 14."),
        new("Metronidazole", 250, "Tablet", 210, Ravi, true, "For gut infections. Bitter: hide it in food. Pack of 10."),
        new("Meloxicam", 1, "Tablet", 290, Chenab, true, "Pain relief and anti-inflammatory. Give with food. Pack of 10."),
        new("Carprofen", 50, "Tablet", 520, Chenab, true, "Pain relief for dogs. Never for cats. Pack of 10."),
        new("Gabapentin", 100, "Capsule", 360, Ravi, true, "For nerve pain and for stressful days. Pack of 10."),
        new("Prednisolone", 5, "Tablet", 180, Ravi, true, "Steroid. Never stop it suddenly. Pack of 20."),
        new("Furosemide", 40, "Tablet", 160, Indus, true, "Removes fluid from the lungs. Keep water available. Pack of 20."),
        new("Pimobendan", 5, "Tablet", 1450, Indus, true, "Strengthens the heartbeat. Give an hour before food. Pack of 30."),
        new("Enalapril", 5, "Tablet", 240, Indus, true, "For heart and kidney disease. Pack of 20."),
        new("Amlodipine", 5, "Tablet", 190, Indus, true, "Lowers blood pressure, mostly in older cats. Pack of 20."),
        new("Methimazole", 5, "Tablet", 620, Indus, true, "For an overactive thyroid. Pack of 30."),
        new("Insulin glargine", null, "Injection", 3850, Indus, true, "100 IU/ml, 3 ml pen. Keep it in the fridge."),
        new("Metoclopramide", 10, "Tablet", 140, Ravi, true, "Against vomiting, and for slow guts in rabbits. Pack of 10."),
        new("Maropitant", 24, "Tablet", 1250, Chenab, true, "Against vomiting and travel sickness. Pack of 4."),
        new("Omeprazole", 20, "Capsule", 260, Ravi, false, "Protects the stomach. Pack of 14."),
        new("Fenbendazole", 500, "Tablet", 150, Chenab, false, "Dewormer. One tablet for 10 kg."),
        new("Praziquantel", 50, "Tablet", 220, Chenab, false, "Against tapeworm. One tablet for 10 kg."),
        new("Flea and tick spot-on, dogs", null, "Drops", 950, Indus, false, "One pipette a month, between the shoulders."),
        new("Flea and tick spot-on, cats", null, "Drops", 850, Indus, false, "One pipette a month, at the back of the neck."),
        new("Cetirizine", 10, "Tablet", 120, Ravi, false, "Against itching. Pack of 10."),
        new("Chlorhexidine shampoo", null, "Other", 1150, Indus, false, "200 ml. Leave on for ten minutes, then rinse."),
        new("Clotrimazole ear drops", null, "Drops", 560, Ravi, true, "10 ml. Clean the ear first."),
        new("Tobramycin eye drops", null, "Drops", 340, Ravi, true, "5 ml. Throw away four weeks after opening."),
        new("Lubricating eye gel", null, "Ointment", 420, Ravi, false, "10 g. For dry eyes, up to four times a day."),
        new("Silver sulfadiazine cream", null, "Ointment", 390, Ravi, false, "25 g. For small wounds and burns."),
        new("Self-adhesive bandage", null, "Bandage", 280, Indus, false, "5 cm × 4.5 m. Change it every second day."),
        new("Glucosamine and chondroitin", 500, "Supplement", 1650, Indus, false, "For stiff joints. Pack of 60."),
        new("Omega-3 fish oil", 1000, "Supplement", 1200, Indus, false, "For skin, coat and joints. Pack of 60."),
        new("Probiotic paste", null, "Supplement", 890, Chenab, false, "15 ml. After stomach upsets and antibiotics."),
        new("Bird multivitamin drops", null, "Supplement", 460, Chenab, false, "30 ml. Two drops in fresh water every day."),
        new("Lactulose", null, "Syrup", 330, Ravi, false, "120 ml. Against constipation."),
    ];

    public static readonly DemoTest[] LabTests =
    [
        new("Complete blood count", "Haematology", 2500, 24, "Red cells, white cells and platelets. Shows infection, anaemia and clotting problems.",
            "Red cells, white cells and platelets all within the normal range."),
        new("Liver function", "Biochemistry", 3500, 24, "ALT, ALP and bilirubin. Often asked for before an anaesthetic.",
            "ALT 48 U/l, ALP 72 U/l, bilirubin 0.2 mg/dl. All normal."),
        new("Kidney function", "Biochemistry", 3500, 24, "Creatinine and urea. No food for 8 hours before the test.",
            "Creatinine 1.1 mg/dl, urea 24 mg/dl. Both normal."),
        new("Urinalysis", "Biochemistry", 1500, 12, "Bring a fresh sample in a clean container, under two hours old.",
            "No glucose, protein or crystals. Specific gravity 1.035."),
        new("Faecal examination", "Parasitology", 1200, 12, "Looks for worm eggs and other parasites. Bring a fresh sample.", "No parasites seen."),
        new("Skin scraping", "Parasitology", 1800, 24, "Looks for mites, yeast and bacteria. No bath for three days before.", "No mites. A few yeast cells, not significant."),
        new("Thyroid panel (T4)", "Hormones", 4500, 48, "For cats that lose weight while eating well, and dogs that gain it.", "T4 2.1 µg/dl. Normal."),
        new("Tick-borne disease panel", "Serology", 4800, 24, "Ehrlichia, Anaplasma and Babesia, from one blood sample.", "Negative for all three."),
        new("Culture and sensitivity", "Microbiology", 5500, 72, "Finds the bacteria and which antibiotic works on them.", "No growth after 72 hours."),
        new("Needle sample (cytology)", "Pathology", 3000, 48, "Cells from a lump, taken with a fine needle. No anaesthetic needed.", "Normal fat cells only."),
        new("Chest X-ray", "Imaging", 5000, 4, "Heart, lungs and windpipe, in two views.", "Heart size normal, lungs clear."),
        new("Limb X-ray", "Imaging", 4000, 4, "One leg or joint, in two views.", "No fracture. Joint spaces normal."),
        new("Abdominal ultrasound", "Imaging", 6000, 4, "Liver, kidneys, bladder and gut. No food for 8 hours before the test.", "All organs normal in size and texture."),
    ];

    public static readonly DemoVisit[] Visits =
    [
        // ---------------------------------------------------------------- dogs
        new("Dog", "General", "Yearly vaccination is due", "Healthy. Heart, lungs and temperature normal.",
            "DHPPi, leptospirosis and rabies boosters given. Next due in 12 months.") { Record = MedicalRecordType.Vaccination },
        new("Dog", "General", "Vomiting since last night and not eating", "Upset stomach after eating table scraps.",
            "Anti-sickness injection given. Boiled chicken and rice in small meals for 3 days. Come back if the vomiting goes on past tomorrow.")
            { Urgent = true, Medicines = ["Omeprazole", "Probiotic paste"] },
        new("Dog", "General", "Worms in the stool", "Roundworms.",
            "Fenbendazole once a day for 3 days, then again in two weeks. After that, every three months.")
            { Record = MedicalRecordType.Prescription, Tests = [("Faecal examination", "Roundworm eggs (Toxocara canis) seen.")], Medicines = ["Fenbendazole"] },
        new("Dog", "General", "Tired, pale gums, and we found ticks last week", "Tick fever (Ehrlichia).",
            "Doxycycline with food for 28 days. Tick treatment every month from now on, all year round.")
            {
                Urgent = true, Record = MedicalRecordType.Prescription, Medicines = ["Doxycycline", "Flea and tick spot-on, dogs"],
                Tests = [("Complete blood count", "Platelets low (92 × 10⁹/l) and mild anaemia. The rest is normal."), ("Tick-borne disease panel", "Ehrlichia canis: positive. Anaplasma and Babesia: negative.")],
                Again = ("Blood check after tick fever", "Gums pink, energy back. Platelets normal again.", "Finish the last week of doxycycline. Keep up the monthly tick treatment.", 24),
            },
        new("Dog", "General", "Needs a certificate to fly to Karachi", "Fit to travel.",
            "Health certificate issued, valid for 10 days. Rabies vaccination is up to date.") { Record = MedicalRecordType.Other },
        new("Dog", "General", "A honking cough since the weekend at the kennels", "Kennel cough.",
            "Two weeks of rest, a harness instead of a collar, and no meeting other dogs. It goes by itself."),
        new("Dog", "General", "Slides along the carpet on the bottom", "Full anal glands.",
            "Emptied at the clinic. A spoon of pumpkin with every meal helps to keep them empty."),
        new("Dog", "Skin", "Scratching all the time, with red patches on the belly", "Flea allergy with a skin infection on top.",
            "Cephalexin twice a day for 14 days and a medicated bath twice a week. Treat every pet in the house for fleas, every month.")
            {
                Record = MedicalRecordType.Prescription, Medicines = ["Cephalexin", "Chlorhexidine shampoo", "Flea and tick spot-on, dogs"],
                Tests = [("Skin scraping", "No mites. Bacteria seen in large numbers, along with flea dirt.")],
                Again = ("Skin check after the antibiotics", "The rash has gone and the coat is growing back.", "Stop the antibiotics. Keep the monthly flea treatment going.", 16),
            },
        new("Dog", "Skin", "Shaking the head, and one ear smells", "Yeast infection in the right ear.",
            "Ear cleaned at the clinic. Drops twice a day for 10 days. Dry the ears well after every bath.")
            { Record = MedicalRecordType.Prescription, Medicines = ["Clotrimazole ear drops"] },
        new("Dog", "Skin", "A wet, sore patch on the hip that gets bigger by the hour", "Hot spot.",
            "Hair clipped and the sore cleaned. Cream twice a day, and the cone stays on until the skin is dry.")
            { Urgent = true, Medicines = ["Silver sulfadiazine cream", "Cetirizine"] },
        new("Dog", "Skin", "Round bald spots on the face and front legs", "Ringworm.",
            "Medicated bath twice a week for six weeks. People can catch it: wash your hands, and no sleeping on the beds for now.")
            {
                Medicines = ["Chlorhexidine shampoo"], Tests = [("Skin scraping", "Ringworm (Microsporum canis) seen. No mites.")],
                Again = ("Ringworm check", "The hair is growing back, and nothing glows under the lamp.", "Stop the baths. The beds are allowed again.", 42),
            },
        new("Dog", "Skin", "Dull coat and dandruff since it got cold", "Dry skin, nothing serious.",
            "Fish oil with the food every day, and a bath once a month at most.") { ByVideo = true, Medicines = ["Omega-3 fish oil"] },
        new("Dog", "Bones", "Limping on a back leg after a run in the park", "Strained knee ligament.",
            "Lead walks only for 6 weeks. Carprofen with food for 10 days. If the knee isn't stable by then, we talk about surgery.")
            {
                Medicines = ["Carprofen", "Glucosamine and chondroitin"], Tests = [("Limb X-ray", "No fracture. Some fluid in the left knee.")],
                Again = ("Knee check, six weeks on", "The knee is stable. A little stiff after rest.", "Build the walks up slowly over a month. No surgery needed.", 42),
            },
        new("Dog", "Bones", "Stiff in the mornings and slow on the stairs", "Arthritis in both hips.",
            "Keep the weight down, short walks twice a day, a soft bed. Joint supplement every day and carprofen on bad days.")
            { MinAge = 6, Medicines = ["Glucosamine and chondroitin", "Carprofen", "Omega-3 fish oil"], Tests = [("Limb X-ray", "Worn cartilage in both hips. No fracture.")] },
        new("Dog", "Teeth", "Bad breath, and drops food while eating", "Heavy tartar and sore gums. One loose tooth.",
            "Teeth cleaned and the loose tooth taken out under anaesthetic. Soft food for a week, then brushing three times a week.")
            { MinAge = 3, Medicines = ["Amoxicillin-clavulanate"], Tests = [("Complete blood count", null), ("Liver function", null)] },
        new("Dog", "Internal", "Drinks a lot and is losing weight", "Diabetes.",
            "Insulin twice a day with meals. We practised the injection together. The same food at the same times, every day.")
            {
                MinAge = 6, Monthly = true, Record = MedicalRecordType.Prescription, Medicines = ["Insulin glargine"],
                Tests = [("Urinalysis", "Glucose +++. No infection."), ("Kidney function", null)],
                Again = ("Glucose check, two weeks on insulin", "Blood glucose between 110 and 180 mg/dl through the day. Thirst back to normal.", "Same dose. Next check in three months.", 15),
            },
        new("Dog", "Heart", "A cough that is worse at night", "Leaking heart valve, with some fluid in the lungs.",
            "Pimobendan twice a day and furosemide once a day. Count the breaths while asleep: more than 30 a minute means come in.")
            {
                MinAge = 7, Monthly = true, Record = MedicalRecordType.Prescription, Medicines = ["Pimobendan", "Furosemide"],
                Tests = [("Chest X-ray", "Heart enlarged on the left side, mild fluid in the lungs.")],
                Again = ("Heart check", "Lungs clear. 22 breaths a minute asleep.", "Keep giving both medicines. Next check in three months.", 28),
            },
        new("Dog", "Behaviour", "Terrified of fireworks, hides and shakes for hours", "Fear of loud noises.",
            "A dark room with music on wedding nights, and a plan to get used to the sound step by step. Gabapentin two hours before, for the worst nights.")
            { ByVideo = true, Medicines = ["Gabapentin"] },
        new("Dog", "Behaviour", "Barks and chews the door when left alone", "Separation anxiety.",
            "Leave for one minute, then two, building up over four weeks. A stuffed food toy each time you go. No scolding when you return.")
            { ByVideo = true, MaxAge = 9, Again = ("How the four weeks went", "Quiet for up to two hours alone.", "Keep going, and vary how long you are away.", 30) },
        new("Dog", "Surgery", "A lump on the chest that has grown", "Fatty lump, harmless.",
            "No surgery needed. Measure it every two months, and come back if it grows past 5 cm or feels hard.")
            { MinAge = 5, Tests = [("Needle sample (cytology)", "Mature fat cells only, as expected in a lipoma.")] },
        new("Dog", "Surgery", "We would like to have her spayed", "Healthy and fit for surgery.",
            "Spayed under general anaesthetic without complications. Cone for 10 days, no baths and no running.")
            {
                Gender = "Female", MaxAge = 4, Medicines = ["Meloxicam"], Tests = [("Complete blood count", null)],
                Again = ("Stitches out", "The wound has healed well.", "Stitches removed. Back to normal walks.", 11),
            },
        new("Dog", "Surgery", "We would like to have him neutered", "Healthy and fit for surgery.",
            "Neutered under general anaesthetic without complications. Cone for 10 days, and only short walks on the lead.")
            {
                Gender = "Male", MaxAge = 4, Medicines = ["Meloxicam"], Tests = [("Complete blood count", null)],
                Again = ("Stitches out", "The wound has healed well.", "Stitches removed. Back to normal walks.", 11),
            },
        new("Dog", "Surgery", "Tore a nail, and it catches on everything", "Nail split down to the quick.",
            "The broken part came off under sedation. Keep the paw dry for five days.")
            { Urgent = true, Medicines = ["Meloxicam", "Self-adhesive bandage"] },
        new("Dog", "Surgery", "Cut a paw on glass, it won't stop bleeding", "Deep cut in the pad, no glass left inside.",
            "Cleaned and stitched. Change the bandage every second day, and put a sock over it outside.")
            { Urgent = true, Medicines = ["Amoxicillin-clavulanate", "Self-adhesive bandage"], Again = ("Paw check and stitches", "Clean and closed.", "Stitches out. Keep to grass for another week.", 10) },
        new("Dog", "Eyes", "One eye is red and watering", "Small scratch on the left eye.",
            "Drops four times a day, and the cone stays on. See me again in five days, eyes can change quickly.")
            { Urgent = true, Record = MedicalRecordType.Prescription, Medicines = ["Tobramycin eye drops"], Again = ("Eye check", "The scratch has healed without a scar.", "Stop the drops.", 5) },

        // ---------------------------------------------------------------- cats
        new("Cat", "General", "Yearly vaccination is due", "Healthy and a good weight.",
            "Cat flu, enteritis and rabies boosters given. Next due in 12 months.") { Record = MedicalRecordType.Vaccination },
        new("Cat", "Cats", "Yearly check-up and vaccination", "Healthy. Teeth clean, heart normal.",
            "Cat flu, enteritis and rabies boosters given. Next due in 12 months.") { Record = MedicalRecordType.Vaccination },
        new("Cat", "Cats", "Goes to the litter tray again and again, only drops come out", "Irritated bladder with crystals.",
            "Urinary food only, wet if possible, and more water bowls. If nothing comes out for 12 hours, come in at once, day or night.")
            {
                Urgent = true, Record = MedicalRecordType.Prescription, Medicines = ["Meloxicam"], Tests = [("Urinalysis", "Struvite crystals and a little blood. pH 7.5.")],
                Again = ("Urine check on the new food", "No crystals. Bladder soft and small.", "Stay on the urinary food. Next check in six months.", 28),
            },
        new("Cat", "General", "Sneezing and runny eyes for four days", "Cat flu.",
            "Doxycycline for 7 days with food. Wipe the eyes with warm water, and warm the food so it smells stronger.")
            { Urgent = true, Record = MedicalRecordType.Prescription, Medicines = ["Doxycycline"] },
        new("Cat", "General", "Strains for a long time in the litter tray", "Constipation, from dry food only.",
            "Lactulose with the food for a week. Wet food from now on, and a second water bowl.") { Urgent = true, Medicines = ["Lactulose"] },
        new("Cat", "General", "Needs a microchip before we move abroad", "Healthy and fit to travel.",
            "Microchip placed and registered, its number is on the certificate. Rabies booster given.") { Record = MedicalRecordType.Other },
        new("Cat", "Internal", "Always hungry but losing weight", "Overactive thyroid.",
            "Methimazole twice a day. Blood test again in four weeks to get the dose right.")
            {
                MinAge = 8, Monthly = true, Record = MedicalRecordType.Prescription, Medicines = ["Methimazole"], Tests = [("Thyroid panel (T4)", "T4 7.8 µg/dl. High.")],
                Again = ("Thyroid check after four weeks", "T4 back in the normal range, and 300 g heavier.", "Same dose. Next check in three months.", 29),
            },
        new("Cat", "Internal", "Drinks more than usual", "Early kidney disease.",
            "Kidney food, wet if possible, and a water fountain. Blood pressure is fine for now.")
            {
                MinAge = 8, Tests = [("Kidney function", "Creatinine 2.3 mg/dl and urea 46 mg/dl. Both high."), ("Urinalysis", "Dilute (1.018). No infection.")],
                Again = ("Kidney values after a month on the food", "Creatinine down to 1.9 mg/dl. Eating well.", "Stay on the kidney food. Next check in three months.", 31),
            },
        new("Cat", "Skin", "Losing hair around the neck", "Flea allergy.",
            "Spot-on treatment today and every month. Wash the bedding at 60 °C.")
            { Medicines = ["Flea and tick spot-on, cats", "Cetirizine"], Tests = [("Skin scraping", "No mites. Flea dirt seen.")] },
        new("Cat", "Skin", "Small scabs all along the back", "Allergic to something in the food.",
            "One kind of meat for eight weeks and no treats. After that we add one thing at a time.")
            { Again = ("How the new food is going", "No new scabs for three weeks.", "Stay on this food. It was probably the fish.", 56) },
        new("Cat", "Surgery", "A small lump between the shoulders", "A reaction to the last vaccination.",
            "It should be gone in four weeks. Come back if it isn't, or if it grows past 2 cm.")
            { Tests = [("Needle sample (cytology)", "Inflamed cells only. Nothing that points to a tumour.")] },
        new("Cat", "Behaviour", "Stopped using the litter tray since we moved house", "Stress after the move. No illness.",
            "A second tray in a quiet corner, the old litter, and one room that stays the same for a month.") { ByVideo = true },
        new("Cat", "Teeth", "Eats on one side only", "Infected tooth, lower left.",
            "Tooth taken out under anaesthetic. Soft food for a week. Antibiotic twice a day until the pack is finished.")
            { MinAge = 3, Medicines = ["Amoxicillin-clavulanate"], Tests = [("Kidney function", null)] },
        new("Cat", "Surgery", "We would like to have her spayed", "Healthy and fit for surgery.",
            "Spayed under general anaesthetic without complications. Keep her indoors and calm for 10 days.")
            { Gender = "Female", MaxAge = 4, Medicines = ["Meloxicam"], Again = ("Stitches out", "The wound has healed well.", "Stitches removed. No need to come back.", 11) },
        new("Cat", "Surgery", "We would like to have him neutered", "Healthy and fit for surgery.",
            "Neutered under general anaesthetic without complications. Paper instead of litter for three days.") { Gender = "Male", MaxAge = 4 },
        new("Cat", "Surgery", "Came home with a bitten paw", "Infected bite, front right paw.",
            "Cleaned and drained. Antibiotic twice a day for 7 days, and no going outside until it has closed.")
            { Urgent = true, Medicines = ["Amoxicillin-clavulanate", "Silver sulfadiazine cream"], Again = ("Paw check", "Closed and dry.", "Finish the antibiotic. May go out again.", 8) },
        new("Cat", "Eyes", "Keeps one eye half closed", "Inflamed eyelids, eye itself fine.",
            "Drops three times a day for a week, and eye gel at night.") { Urgent = true, Record = MedicalRecordType.Prescription, Medicines = ["Tobramycin eye drops", "Lubricating eye gel"] },

        // ---------------------------------------------------------------- birds
        new("Bird", "Exotic", "Plucking feathers from the chest", "No parasites. Bored, and the air is too dry.",
            "A light mist bath every morning, new toys each week and ten hours of dark, quiet sleep.")
            { Medicines = ["Bird multivitamin drops"], Again = ("Feather check", "New feathers coming in on the chest.", "Keep the routine going.", 30) },
        new("Bird", "Exotic", "Sitting fluffed up and quiet since yesterday", "Chest infection.",
            "Doxycycline in the drinking water for 14 days. Keep the cage at 28 °C, away from the kitchen.")
            { Urgent = true, Record = MedicalRecordType.Prescription, Medicines = ["Doxycycline", "Bird multivitamin drops"] },
        new("Bird", "Exotic", "The beak has grown too long", "Overgrown beak, otherwise healthy.", "Beak trimmed. Keep a cuttlebone and a mineral block in the cage."),
        new("Bird", "Exotic", "Only eats sunflower seeds", "Too much fat and too little vitamin A.",
            "Change to pellets over three weeks. Grated carrot and greens every morning, seeds only as a treat.") { ByVideo = true, Medicines = ["Bird multivitamin drops"] },
        new("Bird", "Exotic", "Yearly check-up", "Healthy. Good weight, bright eyes, clean droppings.", "Nails trimmed. See you next year."),

        // ---------------------------------------------------------------- rabbits
        new("Rabbit", "Exotic", "Not eating since this morning and no droppings", "The gut has slowed down.",
            "Fluids and metoclopramide given. Syringe food every four hours tonight, and as much hay as possible.")
            { Urgent = true, Medicines = ["Metoclopramide", "Probiotic paste"], Again = ("Check after the gut trouble", "Eating hay again, droppings normal.", "Hay should be most of the diet. Pellets, one spoon a day.", 3) },
        new("Rabbit", "Exotic", "Dribbling, with a wet chin", "Back teeth too long.", "Teeth trimmed under sedation. More hay and fewer pellets, or they will grow back."),
        new("Rabbit", "Exotic", "Holds the head to one side", "Infection of the inner ear.",
            "Enrofloxacin for three weeks. Pad the cage so there are no falls. The tilt may take a month to go.")
            { Urgent = true, Record = MedicalRecordType.Prescription, Medicines = ["Enrofloxacin"], Again = ("Head tilt check", "Almost straight, and running about again.", "Finish the last days of the antibiotic.", 19) },
        new("Rabbit", "Exotic", "Check-up and nail trim", "Healthy. Teeth and weight fine.", "Nails trimmed. Again in two months."),
    ];

    /// <summary>What owners say about a vet; "{pet}" becomes the pet's name.</summary>
    public static readonly (int Stars, string Text)[] VetReviews =
    [
        (5, "Patient with {pet} and explained every medicine before we left."),
        (5, "Found the problem in ten minutes, after two other clinics had missed it."),
        (5, "{pet} usually hides from vets. Not this time."),
        (4, "Very good advice. Parking is difficult after five."),
        (5, "Called the next day to ask how {pet} was doing."),
        (5, "Clear about what was needed and what wasn't. No extra tests."),
        (3, "The treatment worked, but the visit felt rushed."),
        (5, "Worth the drive across town."),
        (4, "Good vet, but we waited 25 minutes past our time."),
        (5, "Showed me how to do it properly at home. Much easier now."),
        (5, "{pet} was back to normal in three days."),
        (4, "Helpful and kind. A little expensive."),
        (5, "On time, gentle, and the clinic was spotless."),
        (2, "Long wait and a short visit."),
        (5, "Answered all my questions without rushing me."),
        (4, "{pet} is much better. I would have liked the plan in writing."),
        (5, "The best visit we have had. {pet} even took a treat afterwards."),
        (5, "Wrote down the whole plan so my mother could follow it too."),
        (3, "Fine overall. I had to ask twice about side effects."),
        (4, "A thorough check-up. The waiting room is small."),
        (5, "Honest: told us we didn't need the operation."),
        (4, "Knew exactly what to do. Reception was slow to answer the phone."),
        (5, "{pet} trusts this vet, and so do we."),
        (1, "An hour late, and no apology."),
        (5, "Straight answers and no drama."),
        (4, "Took time to look at our old reports. We'll be back."),
    ];

    public static readonly (int Stars, string Text)[] LabReviews =
    [
        (5, "Results the same evening, and our vet had them too."),
        (5, "They got the sample on the first try. {pet} hardly noticed."),
        (4, "Quick and clean. The entrance is hard to find."),
        (5, "A clear report, with the unusual values marked."),
        (4, "Results on time. Our vet explained them to us."),
        (3, "Accurate, but the results came a day late."),
        (4, "Friendly staff. {pet} was calm the whole time."),
        (2, "They needed a second sample, so we had to come back."),
        (5, "In and out in ten minutes."),
        (3, "Fine, though we waited an hour for a short test."),
    ];

    public static readonly (int Stars, string Text)[] StoreReviews =
    [
        (5, "Arrived the next morning, well packed."),
        (5, "They called to check the dose before sending it."),
        (4, "Good service. The box was a little dented."),
        (5, "Everything in stock, and cheaper than my usual shop."),
        (4, "Delivered in two days, as promised."),
        (3, "Took four days instead of two."),
        (5, "The right medicine, with a long expiry date."),
        (2, "One item was missing and came later."),
        (4, "Easy to order. A message when it's on the way would help."),
        (5, "Kept the insulin cold the whole way. Impressed."),
        (4, "Polite rider, correct order."),
    ];
}
