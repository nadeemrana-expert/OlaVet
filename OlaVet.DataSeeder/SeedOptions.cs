namespace OlaVet.DataSeeder;

/// <summary>
/// Seeder settings, bound from the "Seed" configuration section. Passwords have no defaults on purpose:
/// set them with user-secrets (or environment variables such as Seed__AdminPassword), never in source.
/// </summary>
public sealed class SeedOptions
{
    public const string SectionName = "Seed";

    public string? AdminEmail { get; set; }
    public string? AdminPassword { get; set; }

    /// <summary>Password given to every generated demo account (owners, vets, lab and store staff).</summary>
    public string? DemoUserPassword { get; set; }

    // How many of each to take from DemoPeople, from the top; the defaults are all of them.
    public int Owners { get; set; } = 40;
    public int Vets { get; set; } = 12;
    public int Labs { get; set; } = 4;
    public int Stores { get; set; } = 4;

    /// <summary>Fixed random seed so every run generates the same demo data.</summary>
    public int RandomSeed { get; set; } = 20260101;
}

public sealed class SeedConfigurationException(string message) : Exception(message);
