using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OlaVet.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class PetOwnerPhoneNotUnique : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_pet_owners_contact_number",
                table: "pet_owners");

            migrationBuilder.CreateIndex(
                name: "ix_pet_owners_contact_number",
                table: "pet_owners",
                column: "contact_number");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_pet_owners_contact_number",
                table: "pet_owners");

            migrationBuilder.CreateIndex(
                name: "ix_pet_owners_contact_number",
                table: "pet_owners",
                column: "contact_number",
                unique: true);
        }
    }
}
