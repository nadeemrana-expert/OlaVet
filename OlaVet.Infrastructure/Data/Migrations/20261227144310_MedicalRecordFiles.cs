using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace OlaVet.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class MedicalRecordFiles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // The old path columns were never written (nothing linked an upload to a record), so dropping them
            // loses nothing. Refuse rather than silently discard if that ever turns out not to be true.
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM medical_records WHERE attachment_path IS NOT NULL)
                       OR EXISTS (SELECT 1 FROM lab_appointment_tests WHERE result_file IS NOT NULL) THEN
                        RAISE EXCEPTION 'attachment_path or result_file holds data; move those files to stored_files before this migration';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropColumn(
                name: "attachment_path",
                table: "medical_records");

            migrationBuilder.DropColumn(
                name: "result_file",
                table: "lab_appointment_tests");

            migrationBuilder.AddColumn<Guid>(
                name: "attachment_file_id",
                table: "medical_records",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "updated_at",
                table: "medical_records",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "result_file_id",
                table: "lab_appointment_tests",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "stored_files",
                columns: table => new
                {
                    stored_file_id = table.Column<Guid>(type: "uuid", nullable: false),
                    file_name = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    content_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    size_bytes = table.Column<long>(type: "bigint", nullable: false),
                    sha256 = table.Column<string>(type: "character(64)", fixedLength: true, maxLength: 64, nullable: false),
                    uploaded_by_user_id = table.Column<int>(type: "integer", nullable: false),
                    uploaded_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_stored_files", x => x.stored_file_id);
                    table.CheckConstraint("ck_stored_files_size", "size_bytes > 0");
                    table.ForeignKey(
                        name: "fk_stored_files_users_uploaded_by_user_id",
                        column: x => x.uploaded_by_user_id,
                        principalTable: "users",
                        principalColumn: "user_id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "stored_file_contents",
                columns: table => new
                {
                    stored_file_id = table.Column<Guid>(type: "uuid", nullable: false),
                    data = table.Column<byte[]>(type: "bytea", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_stored_file_contents", x => x.stored_file_id);
                    table.ForeignKey(
                        name: "fk_stored_file_contents_stored_files_stored_file_id",
                        column: x => x.stored_file_id,
                        principalTable: "stored_files",
                        principalColumn: "stored_file_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "permissions",
                columns: new[] { "permission_id", "category", "created_date", "description", "is_active", "modified_date", "name" },
                values: new object[,]
                {
                    { 38, "MedicalRecords", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "View medical records", true, null, "records.read" },
                    { 39, "MedicalRecords", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Write medical records", true, null, "records.create" },
                    { 40, "MedicalRecords", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Edit own medical records", true, null, "records.update" },
                    { 41, "MedicalRecords", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Delete medical records", true, null, "records.delete" }
                });

            migrationBuilder.InsertData(
                table: "role_permissions",
                columns: new[] { "permission_id", "role_id" },
                values: new object[,]
                {
                    { 38, 1 },
                    { 39, 1 },
                    { 40, 1 },
                    { 41, 1 },
                    { 38, 2 },
                    { 39, 2 },
                    { 40, 2 },
                    { 38, 3 },
                    { 39, 3 },
                    { 40, 3 },
                    { 41, 3 }
                });

            migrationBuilder.CreateIndex(
                name: "ix_medical_records_attachment_file_id",
                table: "medical_records",
                column: "attachment_file_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_lab_appointment_tests_result_file_id",
                table: "lab_appointment_tests",
                column: "result_file_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_stored_files_uploaded_by_user_id",
                table: "stored_files",
                column: "uploaded_by_user_id");

            migrationBuilder.AddForeignKey(
                name: "fk_lab_appointment_tests_stored_files_result_file_id",
                table: "lab_appointment_tests",
                column: "result_file_id",
                principalTable: "stored_files",
                principalColumn: "stored_file_id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "fk_medical_records_stored_files_attachment_file_id",
                table: "medical_records",
                column: "attachment_file_id",
                principalTable: "stored_files",
                principalColumn: "stored_file_id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_lab_appointment_tests_stored_files_result_file_id",
                table: "lab_appointment_tests");

            migrationBuilder.DropForeignKey(
                name: "fk_medical_records_stored_files_attachment_file_id",
                table: "medical_records");

            migrationBuilder.DropTable(
                name: "stored_file_contents");

            migrationBuilder.DropTable(
                name: "stored_files");

            migrationBuilder.DropIndex(
                name: "ix_medical_records_attachment_file_id",
                table: "medical_records");

            migrationBuilder.DropIndex(
                name: "ix_lab_appointment_tests_result_file_id",
                table: "lab_appointment_tests");

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 38, 1 });

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 39, 1 });

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 40, 1 });

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 41, 1 });

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 38, 2 });

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 39, 2 });

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 40, 2 });

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 38, 3 });

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 39, 3 });

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 40, 3 });

            migrationBuilder.DeleteData(
                table: "role_permissions",
                keyColumns: new[] { "permission_id", "role_id" },
                keyValues: new object[] { 41, 3 });

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "permission_id",
                keyValue: 38);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "permission_id",
                keyValue: 39);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "permission_id",
                keyValue: 40);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "permission_id",
                keyValue: 41);

            migrationBuilder.DropColumn(
                name: "attachment_file_id",
                table: "medical_records");

            migrationBuilder.DropColumn(
                name: "updated_at",
                table: "medical_records");

            migrationBuilder.DropColumn(
                name: "result_file_id",
                table: "lab_appointment_tests");

            migrationBuilder.AddColumn<string>(
                name: "attachment_path",
                table: "medical_records",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "result_file",
                table: "lab_appointment_tests",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);
        }
    }
}
