namespace OlaVet.Domain.Entities;

/// <summary>
/// How one lab differs from the shared test catalogue: a test it doesn't offer, or offers at its own fee.
/// A lab with no row for a test offers it at the list price, so new tests and new labs need no setting up.
/// </summary>
public class LabTestSetting
{
    public int LabId { get; set; }
    public int LabTestId { get; set; }

    public bool IsOffered { get; set; } = true;

    /// <summary>The lab's own fee, before its discount; null uses the catalogue's list price.</summary>
    public decimal? Fee { get; set; }

    public virtual Lab Lab { get; set; } = null!;
    public virtual LabTest LabTest { get; set; } = null!;
}
