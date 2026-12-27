using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OlaVet.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class PaymentRefundsAndLabStatus : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "refunded_at",
                table: "vet_payments",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "refunded_at",
                table: "store_payments",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "refunded_at",
                table: "lab_payments",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.InsertData(
                table: "role_permissions",
                columns: new[] { "permission_id", "role_id" },
                values: new object[] { 16, 4 });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 16, 4 });

            migrationBuilder.DropColumn(
                name: "refunded_at",
                table: "vet_payments");

            migrationBuilder.DropColumn(
                name: "refunded_at",
                table: "store_payments");

            migrationBuilder.DropColumn(
                name: "refunded_at",
                table: "lab_payments");
        }
    }
}
