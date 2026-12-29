namespace OlaVet.Application.DTOs.Catalogue;

/// <summary>A medicine as the admin manages it, retired ones included.</summary>
public record MedicineDto
{
    public int MedicineId { get; init; }
    public string MedicineName { get; init; } = string.Empty;
    public int? Mg { get; init; }

    /// <summary>What pharmacies charge unless they set their own price.</summary>
    public decimal Price { get; init; }
    public int? MedicineTypeId { get; init; }
    public string? MedicineType { get; init; }
    public string? Manufacturer { get; init; }
    public string? Description { get; init; }
    public bool RequiresPrescription { get; init; }

    /// <summary>False once retired: no pharmacy can sell it, past orders keep it.</summary>
    public bool IsActive { get; init; }
}

/// <summary>POST and PUT /catalogue/medicines. PUT replaces every field.</summary>
public record SaveMedicineDto
{
    public string MedicineName { get; init; } = string.Empty;
    public int? Mg { get; init; }
    public decimal Price { get; init; }
    public int? MedicineTypeId { get; init; }
    public string? Manufacturer { get; init; }
    public string? Description { get; init; }
    public bool RequiresPrescription { get; init; }
    public bool IsActive { get; init; } = true;
}

public record MedicineTypeDto(int MedicineTypeId, string TypeName);

/// <summary>A lab test as the admin manages it, retired ones included.</summary>
public record CatalogueTestDto
{
    public int LabTestId { get; init; }
    public string LabTestName { get; init; } = string.Empty;
    public string? LabTestType { get; init; }
    public string? LabTestDescription { get; init; }

    /// <summary>What labs charge, before their discount, unless they set their own fee.</summary>
    public decimal TestFee { get; init; }
    public int? TurnaroundTimeHours { get; init; }

    /// <summary>False once retired: no lab can offer it, past bookings keep it.</summary>
    public bool IsActive { get; init; }
}

/// <summary>POST and PUT /catalogue/lab-tests. PUT replaces every field.</summary>
public record SaveLabTestDto
{
    public string LabTestName { get; init; } = string.Empty;
    public string? LabTestType { get; init; }
    public string? LabTestDescription { get; init; }
    public decimal TestFee { get; init; }
    public int? TurnaroundTimeHours { get; init; }
    public bool IsActive { get; init; } = true;
}
