using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OlaVet.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class CatalogueManage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "permissions",
                columns: new[] { "permission_id", "category", "created_date", "description", "is_active", "modified_date", "name" },
                values: new object[] { 42, "Admin", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Manage the medicine and lab test catalogue", true, null, "catalogue.manage" });

            migrationBuilder.InsertData(
                table: "role_permissions",
                columns: new[] { "permission_id", "role_id" },
                values: new object[] { 42, 1 });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 42, 1 });

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "permission_id",
                keyValue: 42);
        }
    }
}
