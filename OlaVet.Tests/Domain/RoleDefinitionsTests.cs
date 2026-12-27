using System.Reflection;
using FluentAssertions;
using OlaVet.Application.Security;

namespace OlaVet.Tests.Domain;

/// <summary>Keeps the seeded authorization data consistent with the permission constants used in code.</summary>
public class RoleDefinitionsTests
{
    private static readonly string[] PermissionConstants = typeof(Permissions)
        .GetFields(BindingFlags.Public | BindingFlags.Static)
        .Where(f => f.IsLiteral)
        .Select(f => (string)f.GetRawConstantValue()!)
        .ToArray();

    [Fact]
    public void EveryPermissionConstant_IsSeeded() =>
        RoleDefinitions.AllPermissions.Select(p => p.Name).Should().BeEquivalentTo(PermissionConstants);

    [Fact]
    public void Ids_AreUnique()
    {
        RoleDefinitions.Roles.Select(r => r.Id).Should().OnlyHaveUniqueItems();
        RoleDefinitions.AllPermissions.Select(p => p.Id).Should().OnlyHaveUniqueItems();
    }

    [Fact]
    public void EveryRole_HasPermissions_AndOnlyKnownOnes()
    {
        RoleDefinitions.PermissionsByRole.Keys.Should().BeEquivalentTo(RoleDefinitions.Roles.Select(r => r.Name));
        foreach (var (role, permissions) in RoleDefinitions.PermissionsByRole)
        {
            permissions.Should().NotBeEmpty($"role {role} should grant something");
            permissions.Should().OnlyHaveUniqueItems().And.BeSubsetOf(PermissionConstants);
        }
    }

    [Fact]
    public void Admin_HasEveryPermission() =>
        RoleDefinitions.PermissionsByRole[RoleNames.Admin].Should().BeEquivalentTo(PermissionConstants);

    [Theory]
    [InlineData(RoleNames.Vet, Permissions.AppointmentsUpdate)]
    [InlineData(RoleNames.LabTechnician, Permissions.AppointmentsUpdate)]
    [InlineData(RoleNames.PetOwner, Permissions.AppointmentsCancel)]
    [InlineData(RoleNames.PetOwner, Permissions.OrdersCancel)]
    [InlineData(RoleNames.StoreManager, Permissions.OrdersUpdate)]
    public void EachRole_CanReachTheStatusEndpointsItNeeds(string role, string permission) =>
        RoleDefinitions.PermissionsByRole[role].Should().Contain(permission);

    [Theory]
    [InlineData(RoleNames.Vet, new[] { Permissions.RecordsRead, Permissions.RecordsCreate, Permissions.RecordsUpdate })]
    [InlineData(RoleNames.PetOwner, new[] { Permissions.RecordsRead, Permissions.RecordsCreate, Permissions.RecordsUpdate, Permissions.RecordsDelete })]
    [InlineData(RoleNames.LabTechnician, new string[0])]
    [InlineData(RoleNames.StoreManager, new string[0])]
    public void MedicalRecords_AreOpenOnlyToVetsAndOwners(string role, string[] expected) =>
        RoleDefinitions.PermissionsByRole[role].Where(p => p.StartsWith("records.")).Should().BeEquivalentTo(expected);
}
