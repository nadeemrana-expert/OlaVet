using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace OlaVet.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class StaffTools : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "price",
                table: "inventories",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "lab_test_settings",
                columns: table => new
                {
                    lab_id = table.Column<int>(type: "integer", nullable: false),
                    lab_test_id = table.Column<int>(type: "integer", nullable: false),
                    is_offered = table.Column<bool>(type: "boolean", nullable: false),
                    fee = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lab_test_settings", x => new { x.lab_id, x.lab_test_id });
                    table.CheckConstraint("ck_lab_test_settings_fee", "fee > 0");
                    table.ForeignKey(
                        name: "fk_lab_test_settings_lab_tests_lab_test_id",
                        column: x => x.lab_test_id,
                        principalTable: "lab_tests",
                        principalColumn: "lab_test_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_lab_test_settings_labs_lab_id",
                        column: x => x.lab_id,
                        principalTable: "labs",
                        principalColumn: "lab_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "role_permissions",
                columns: new[] { "permission_id", "role_id" },
                values: new object[,]
                {
                    { 28, 4 },
                    { 32, 5 }
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_inventories_price",
                table: "inventories",
                sql: "price > 0");

            migrationBuilder.CreateIndex(
                name: "ix_lab_test_settings_lab_test_id",
                table: "lab_test_settings",
                column: "lab_test_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "lab_test_settings");

            migrationBuilder.DropCheckConstraint(
                name: "ck_inventories_price",
                table: "inventories");

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 28, 4 });

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 32, 5 });

            migrationBuilder.DropColumn(
                name: "price",
                table: "inventories");
        }
    }
}
