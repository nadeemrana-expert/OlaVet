// =============================================
// File: OlaVet.Domain/Entities/LabAppointmentTest.cs
// Tests within a lab appointment
// =============================================

namespace OlaVet.Domain.Entities;

/// <summary>
/// Lab appointment test - a specific test within an appointment
/// Example: CBC test in appointment #123
/// </summary>
public class LabAppointmentTest
{
    public int LabAppointmentTestId { get; set; }

    // Foreign Keys
    public int LabAppointmentId { get; set; }
    public int LabTestId { get; set; }

    /// <summary>
    /// The test's fee at booking time, after the lab's discount. Copied rather than looked up later,
    /// so a future price change never alters what the owner was charged.
    /// </summary>
    public decimal Fee { get; set; }

    // Test Results
    public string? TestResult { get; set; }
    public DateTime? ResultDate { get; set; }

    /// <summary>The lab's report as a PDF or image, alongside (or instead of) the text result.</summary>
    public Guid? ResultFileId { get; set; }

    // Navigation properties
    public virtual LabAppointment LabAppointment { get; set; } = null!;
    public virtual LabTest LabTest { get; set; } = null!;
    public virtual StoredFile? ResultFile { get; set; }
}
