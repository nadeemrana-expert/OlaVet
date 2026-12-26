using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace OlaVet.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:PostgresExtension:citext", ",,");

            migrationBuilder.CreateTable(
                name: "lab_tests",
                columns: table => new
                {
                    lab_test_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    lab_test_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    lab_test_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    lab_test_description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    test_fee = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    turnaround_time_hours = table.Column<int>(type: "integer", nullable: true),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    modified_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lab_tests", x => x.lab_test_id);
                });

            migrationBuilder.CreateTable(
                name: "labs",
                columns: table => new
                {
                    lab_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    lab_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    lab_address = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    wait_time = table.Column<int>(type: "integer", nullable: true),
                    experience = table.Column<int>(type: "integer", nullable: true),
                    contact_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    discount = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false, defaultValue: 0m),
                    specialization = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    modified_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_labs", x => x.lab_id);
                    table.CheckConstraint("ck_labs_discount", "discount >= 0 AND discount <= 100");
                });

            migrationBuilder.CreateTable(
                name: "medicine_types",
                columns: table => new
                {
                    medicine_type_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    type_name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    description = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_medicine_types", x => x.medicine_type_id);
                });

            migrationBuilder.CreateTable(
                name: "permissions",
                columns: table => new
                {
                    permission_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    description = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    category = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    modified_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_permissions", x => x.permission_id);
                });

            migrationBuilder.CreateTable(
                name: "pet_owners",
                columns: table => new
                {
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    owner_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    email = table.Column<string>(type: "citext", nullable: false),
                    contact_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    home_address = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    date_of_birth = table.Column<DateOnly>(type: "date", nullable: true),
                    gender = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    wallet = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false, defaultValue: 0m),
                    registration_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    modified_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_pet_owners", x => x.pet_owner_id);
                    table.CheckConstraint("ck_pet_owners_wallet", "wallet >= 0");
                });

            migrationBuilder.CreateTable(
                name: "roles",
                columns: table => new
                {
                    role_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    description = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    modified_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_roles", x => x.role_id);
                });

            migrationBuilder.CreateTable(
                name: "stores",
                columns: table => new
                {
                    store_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    store_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    store_address = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    since = table.Column<DateOnly>(type: "date", nullable: true),
                    opening_time = table.Column<TimeOnly>(type: "time without time zone", nullable: true),
                    closing_time = table.Column<TimeOnly>(type: "time without time zone", nullable: true),
                    contact_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    modified_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_stores", x => x.store_id);
                });

            migrationBuilder.CreateTable(
                name: "vets",
                columns: table => new
                {
                    vet_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    vet_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    specialization = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    clinic_location = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    fee = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    contact_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    email = table.Column<string>(type: "citext", nullable: true),
                    years_of_experience = table.Column<int>(type: "integer", nullable: true),
                    license_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    modified_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_vets", x => x.vet_id);
                });

            migrationBuilder.CreateTable(
                name: "medicines",
                columns: table => new
                {
                    medicine_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    medicine_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    mg = table.Column<int>(type: "integer", nullable: true),
                    price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    medicine_type_id = table.Column<int>(type: "integer", nullable: true),
                    manufacturer = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    requires_prescription = table.Column<bool>(type: "boolean", nullable: false),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    modified_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_medicines", x => x.medicine_id);
                    table.ForeignKey(
                        name: "fk_medicines_medicine_types_medicine_type_id",
                        column: x => x.medicine_type_id,
                        principalTable: "medicine_types",
                        principalColumn: "medicine_type_id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "pets",
                columns: table => new
                {
                    pet_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    species = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    breed = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    pet_weight = table.Column<decimal>(type: "numeric(8,2)", precision: 8, scale: 2, nullable: true),
                    color = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    gender = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    date_of_birth = table.Column<DateOnly>(type: "date", nullable: true),
                    registration_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    modified_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_pets", x => x.pet_id);
                    table.ForeignKey(
                        name: "fk_pets_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "wallet_transactions",
                columns: table => new
                {
                    wallet_transaction_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    balance_after = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    reference = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_wallet_transactions", x => x.wallet_transaction_id);
                    table.CheckConstraint("ck_wallet_transactions_amount_nonzero", "amount <> 0");
                    table.CheckConstraint("ck_wallet_transactions_balance_after", "balance_after >= 0");
                    table.ForeignKey(
                        name: "fk_wallet_transactions_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "role_permissions",
                columns: table => new
                {
                    role_id = table.Column<int>(type: "integer", nullable: false),
                    permission_id = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_role_permissions", x => new { x.role_id, x.permission_id });
                    table.ForeignKey(
                        name: "fk_role_permissions_permissions_permission_id",
                        column: x => x.permission_id,
                        principalTable: "permissions",
                        principalColumn: "permission_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_role_permissions_roles_role_id",
                        column: x => x.role_id,
                        principalTable: "roles",
                        principalColumn: "role_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "medicine_orders",
                columns: table => new
                {
                    medicine_order_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    store_id = table.Column<int>(type: "integer", nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    order_date_time = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    total_amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    delivery_address = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    delivered_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_medicine_orders", x => x.medicine_order_id);
                    table.CheckConstraint("ck_medicine_orders_total_amount", "total_amount >= 0");
                    table.ForeignKey(
                        name: "fk_medicine_orders_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_medicine_orders_stores_store_id",
                        column: x => x.store_id,
                        principalTable: "stores",
                        principalColumn: "store_id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "education_qualifications",
                columns: table => new
                {
                    education_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    vet_id = table.Column<int>(type: "integer", nullable: false),
                    qualification_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    institute = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    year_of_degree = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_education_qualifications", x => x.education_id);
                    table.ForeignKey(
                        name: "fk_education_qualifications_vets_vet_id",
                        column: x => x.vet_id,
                        principalTable: "vets",
                        principalColumn: "vet_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "services",
                columns: table => new
                {
                    service_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    vet_id = table.Column<int>(type: "integer", nullable: false),
                    service_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    service_description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    service_fee = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_services", x => x.service_id);
                    table.ForeignKey(
                        name: "fk_services_vets_vet_id",
                        column: x => x.vet_id,
                        principalTable: "vets",
                        principalColumn: "vet_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "users",
                columns: table => new
                {
                    user_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    email = table.Column<string>(type: "citext", nullable: false),
                    password_hash = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                    first_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    last_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    phone_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    email_confirmed = table.Column<bool>(type: "boolean", nullable: false),
                    is_locked_out = table.Column<bool>(type: "boolean", nullable: false),
                    lockout_end = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    failed_login_attempts = table.Column<int>(type: "integer", nullable: false),
                    last_login_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    two_factor_enabled = table.Column<bool>(type: "boolean", nullable: false),
                    two_factor_secret = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    gdpr_consent_given = table.Column<bool>(type: "boolean", nullable: false),
                    gdpr_consent_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: true),
                    vet_id = table.Column<int>(type: "integer", nullable: true),
                    lab_id = table.Column<int>(type: "integer", nullable: true),
                    store_id = table.Column<int>(type: "integer", nullable: true),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    modified_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_users", x => x.user_id);
                    table.ForeignKey(
                        name: "fk_users_labs_lab_id",
                        column: x => x.lab_id,
                        principalTable: "labs",
                        principalColumn: "lab_id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_users_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_users_stores_store_id",
                        column: x => x.store_id,
                        principalTable: "stores",
                        principalColumn: "store_id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_users_vets_vet_id",
                        column: x => x.vet_id,
                        principalTable: "vets",
                        principalColumn: "vet_id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "vet_availabilities",
                columns: table => new
                {
                    availability_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    vet_id = table.Column<int>(type: "integer", nullable: false),
                    day_of_week = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    start_time = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                    end_time = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                    slot_duration_minutes = table.Column<int>(type: "integer", nullable: false),
                    is_available = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_vet_availabilities", x => x.availability_id);
                    table.CheckConstraint("ck_vet_availabilities_slot_duration", "slot_duration_minutes > 0");
                    table.CheckConstraint("ck_vet_availabilities_time_range", "end_time > start_time");
                    table.ForeignKey(
                        name: "fk_vet_availabilities_vets_vet_id",
                        column: x => x.vet_id,
                        principalTable: "vets",
                        principalColumn: "vet_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "inventories",
                columns: table => new
                {
                    inventory_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    store_id = table.Column<int>(type: "integer", nullable: false),
                    medicine_id = table.Column<int>(type: "integer", nullable: false),
                    quantity = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    last_restocked = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_inventories", x => x.inventory_id);
                    table.CheckConstraint("ck_inventories_quantity", "quantity >= 0");
                    table.ForeignKey(
                        name: "fk_inventories_medicines_medicine_id",
                        column: x => x.medicine_id,
                        principalTable: "medicines",
                        principalColumn: "medicine_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_inventories_stores_store_id",
                        column: x => x.store_id,
                        principalTable: "stores",
                        principalColumn: "store_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "lab_appointments",
                columns: table => new
                {
                    lab_appointment_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    pet_id = table.Column<int>(type: "integer", nullable: false),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    lab_id = table.Column<int>(type: "integer", nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    appointment_date_time = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    notes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    completed_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lab_appointments", x => x.lab_appointment_id);
                    table.ForeignKey(
                        name: "fk_lab_appointments_labs_lab_id",
                        column: x => x.lab_id,
                        principalTable: "labs",
                        principalColumn: "lab_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_lab_appointments_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_lab_appointments_pets_pet_id",
                        column: x => x.pet_id,
                        principalTable: "pets",
                        principalColumn: "pet_id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "medical_records",
                columns: table => new
                {
                    record_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    pet_id = table.Column<int>(type: "integer", nullable: false),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    record_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    vet_id = table.Column<int>(type: "integer", nullable: true),
                    record_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    diagnosis = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    treatment_description = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    attachment_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_medical_records", x => x.record_id);
                    table.ForeignKey(
                        name: "fk_medical_records_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_medical_records_pets_pet_id",
                        column: x => x.pet_id,
                        principalTable: "pets",
                        principalColumn: "pet_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_medical_records_vets_vet_id",
                        column: x => x.vet_id,
                        principalTable: "vets",
                        principalColumn: "vet_id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "vet_appointments",
                columns: table => new
                {
                    vet_appointment_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    pet_id = table.Column<int>(type: "integer", nullable: false),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    vet_id = table.Column<int>(type: "integer", nullable: false),
                    appointment_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    appointment_date_time = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    notes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    created_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    completed_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_vet_appointments", x => x.vet_appointment_id);
                    table.ForeignKey(
                        name: "fk_vet_appointments_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_vet_appointments_pets_pet_id",
                        column: x => x.pet_id,
                        principalTable: "pets",
                        principalColumn: "pet_id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_vet_appointments_vets_vet_id",
                        column: x => x.vet_id,
                        principalTable: "vets",
                        principalColumn: "vet_id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "medicine_order_details",
                columns: table => new
                {
                    order_detail_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    medicine_order_id = table.Column<int>(type: "integer", nullable: false),
                    medicine_id = table.Column<int>(type: "integer", nullable: false),
                    quantity = table.Column<int>(type: "integer", nullable: false),
                    unit_price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_medicine_order_details", x => x.order_detail_id);
                    table.CheckConstraint("ck_medicine_order_details_quantity", "quantity > 0");
                    table.CheckConstraint("ck_medicine_order_details_unit_price", "unit_price >= 0");
                    table.ForeignKey(
                        name: "fk_medicine_order_details_medicine_orders_medicine_order_id",
                        column: x => x.medicine_order_id,
                        principalTable: "medicine_orders",
                        principalColumn: "medicine_order_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_medicine_order_details_medicines_medicine_id",
                        column: x => x.medicine_id,
                        principalTable: "medicines",
                        principalColumn: "medicine_id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "store_payments",
                columns: table => new
                {
                    store_payment_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    medicine_order_id = table.Column<int>(type: "integer", nullable: false),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    store_id = table.Column<int>(type: "integer", nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    payment_date_time = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    payment_method = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    transaction_id = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_store_payments", x => x.store_payment_id);
                    table.CheckConstraint("ck_store_payments_amount", "amount >= 0");
                    table.ForeignKey(
                        name: "fk_store_payments_medicine_orders_medicine_order_id",
                        column: x => x.medicine_order_id,
                        principalTable: "medicine_orders",
                        principalColumn: "medicine_order_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_store_payments_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_store_payments_stores_store_id",
                        column: x => x.store_id,
                        principalTable: "stores",
                        principalColumn: "store_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "store_reviews",
                columns: table => new
                {
                    store_review_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    medicine_order_id = table.Column<int>(type: "integer", nullable: false),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    store_id = table.Column<int>(type: "integer", nullable: false),
                    rating = table.Column<int>(type: "integer", nullable: false),
                    comments = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    review_date_time = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_store_reviews", x => x.store_review_id);
                    table.CheckConstraint("ck_store_reviews_rating", "rating BETWEEN 1 AND 5");
                    table.ForeignKey(
                        name: "fk_store_reviews_medicine_orders_medicine_order_id",
                        column: x => x.medicine_order_id,
                        principalTable: "medicine_orders",
                        principalColumn: "medicine_order_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_store_reviews_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_store_reviews_stores_store_id",
                        column: x => x.store_id,
                        principalTable: "stores",
                        principalColumn: "store_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "refresh_tokens",
                columns: table => new
                {
                    refresh_token_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    token = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                    expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    created_by_ip = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    revoked_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    revoked_by_ip = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    replaced_by_token = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    revoke_reason = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    user_id = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_refresh_tokens", x => x.refresh_token_id);
                    table.ForeignKey(
                        name: "fk_refresh_tokens_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "user_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "user_roles",
                columns: table => new
                {
                    user_id = table.Column<int>(type: "integer", nullable: false),
                    role_id = table.Column<int>(type: "integer", nullable: false),
                    assigned_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_user_roles", x => new { x.user_id, x.role_id });
                    table.ForeignKey(
                        name: "fk_user_roles_roles_role_id",
                        column: x => x.role_id,
                        principalTable: "roles",
                        principalColumn: "role_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_user_roles_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "user_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "lab_appointment_tests",
                columns: table => new
                {
                    lab_appointment_test_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    lab_appointment_id = table.Column<int>(type: "integer", nullable: false),
                    lab_test_id = table.Column<int>(type: "integer", nullable: false),
                    fee = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    test_result = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    result_date = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    result_file = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lab_appointment_tests", x => x.lab_appointment_test_id);
                    table.CheckConstraint("ck_lab_appointment_tests_fee", "fee >= 0");
                    table.ForeignKey(
                        name: "fk_lab_appointment_tests_lab_appointments_lab_appointment_id",
                        column: x => x.lab_appointment_id,
                        principalTable: "lab_appointments",
                        principalColumn: "lab_appointment_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_lab_appointment_tests_lab_tests_lab_test_id",
                        column: x => x.lab_test_id,
                        principalTable: "lab_tests",
                        principalColumn: "lab_test_id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "lab_payments",
                columns: table => new
                {
                    lab_payment_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    lab_appointment_id = table.Column<int>(type: "integer", nullable: false),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    lab_id = table.Column<int>(type: "integer", nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    payment_date_time = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    payment_method = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    transaction_id = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lab_payments", x => x.lab_payment_id);
                    table.CheckConstraint("ck_lab_payments_amount", "amount >= 0");
                    table.ForeignKey(
                        name: "fk_lab_payments_lab_appointments_lab_appointment_id",
                        column: x => x.lab_appointment_id,
                        principalTable: "lab_appointments",
                        principalColumn: "lab_appointment_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_lab_payments_labs_lab_id",
                        column: x => x.lab_id,
                        principalTable: "labs",
                        principalColumn: "lab_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_lab_payments_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "lab_reviews",
                columns: table => new
                {
                    lab_review_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    lab_appointment_id = table.Column<int>(type: "integer", nullable: false),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    lab_id = table.Column<int>(type: "integer", nullable: false),
                    rating = table.Column<int>(type: "integer", nullable: false),
                    comments = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    review_date_time = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lab_reviews", x => x.lab_review_id);
                    table.CheckConstraint("ck_lab_reviews_rating", "rating BETWEEN 1 AND 5");
                    table.ForeignKey(
                        name: "fk_lab_reviews_lab_appointments_lab_appointment_id",
                        column: x => x.lab_appointment_id,
                        principalTable: "lab_appointments",
                        principalColumn: "lab_appointment_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_lab_reviews_labs_lab_id",
                        column: x => x.lab_id,
                        principalTable: "labs",
                        principalColumn: "lab_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_lab_reviews_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "vet_payments",
                columns: table => new
                {
                    vet_payment_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    vet_appointment_id = table.Column<int>(type: "integer", nullable: false),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    vet_id = table.Column<int>(type: "integer", nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    payment_date_time = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    payment_method = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    transaction_id = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_vet_payments", x => x.vet_payment_id);
                    table.CheckConstraint("ck_vet_payments_amount", "amount >= 0");
                    table.ForeignKey(
                        name: "fk_vet_payments_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_vet_payments_vet_appointments_vet_appointment_id",
                        column: x => x.vet_appointment_id,
                        principalTable: "vet_appointments",
                        principalColumn: "vet_appointment_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_vet_payments_vets_vet_id",
                        column: x => x.vet_id,
                        principalTable: "vets",
                        principalColumn: "vet_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "vet_reviews",
                columns: table => new
                {
                    vet_review_id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    vet_appointment_id = table.Column<int>(type: "integer", nullable: false),
                    pet_owner_id = table.Column<int>(type: "integer", nullable: false),
                    vet_id = table.Column<int>(type: "integer", nullable: false),
                    rating = table.Column<int>(type: "integer", nullable: false),
                    comments = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    review_date_time = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_vet_reviews", x => x.vet_review_id);
                    table.CheckConstraint("ck_vet_reviews_rating", "rating BETWEEN 1 AND 5");
                    table.ForeignKey(
                        name: "fk_vet_reviews_pet_owners_pet_owner_id",
                        column: x => x.pet_owner_id,
                        principalTable: "pet_owners",
                        principalColumn: "pet_owner_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_vet_reviews_vet_appointments_vet_appointment_id",
                        column: x => x.vet_appointment_id,
                        principalTable: "vet_appointments",
                        principalColumn: "vet_appointment_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_vet_reviews_vets_vet_id",
                        column: x => x.vet_id,
                        principalTable: "vets",
                        principalColumn: "vet_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "medicine_types",
                columns: new[] { "medicine_type_id", "created_date", "description", "type_name" },
                values: new object[,]
                {
                    { 1, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Solid oral dose", "Tablet" },
                    { 2, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Oral dose in a gelatin shell", "Capsule" },
                    { 3, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Liquid oral medicine", "Syrup" },
                    { 4, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Administered by a vet with a syringe", "Injection" },
                    { 5, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Topical cream or ointment", "Ointment" },
                    { 6, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Eye or ear drops", "Drops" },
                    { 7, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Dressings and wound care", "Bandage" },
                    { 8, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Nutritional supplements and vitamins", "Supplement" },
                    { 9, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Preventive immunization", "Vaccine" },
                    { 10, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Anything that doesn't fit the categories above", "Other" }
                });

            migrationBuilder.InsertData(
                table: "permissions",
                columns: new[] { "permission_id", "category", "created_date", "description", "is_active", "modified_date", "name" },
                values: new object[,]
                {
                    { 1, "PetOwners", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "View pet owner profiles", true, null, "petowners.read" },
                    { 2, "PetOwners", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Create pet owner profiles", true, null, "petowners.create" },
                    { 3, "PetOwners", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Update pet owner profiles", true, null, "petowners.update" },
                    { 4, "PetOwners", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Delete pet owner profiles", true, null, "petowners.delete" },
                    { 5, "Pets", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "View pet information", true, null, "pets.read" },
                    { 6, "Pets", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Register new pets", true, null, "pets.create" },
                    { 7, "Pets", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Update pet information", true, null, "pets.update" },
                    { 8, "Pets", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Remove pets", true, null, "pets.delete" },
                    { 9, "Vets", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "View vet profiles", true, null, "vets.read" },
                    { 10, "Vets", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Create vet profiles", true, null, "vets.create" },
                    { 11, "Vets", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Update vet profiles", true, null, "vets.update" },
                    { 12, "Vets", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Delete vet profiles", true, null, "vets.delete" },
                    { 13, "Vets", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Full vet management", true, null, "vets.manage" },
                    { 14, "Appointments", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "View appointments", true, null, "appointments.read" },
                    { 15, "Appointments", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Book appointments", true, null, "appointments.create" },
                    { 16, "Appointments", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Modify appointments", true, null, "appointments.update" },
                    { 17, "Appointments", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Cancel appointments", true, null, "appointments.cancel" },
                    { 18, "Orders", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "View orders", true, null, "orders.read" },
                    { 19, "Orders", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Place orders", true, null, "orders.create" },
                    { 20, "Orders", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Modify orders", true, null, "orders.update" },
                    { 21, "Orders", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Cancel orders", true, null, "orders.cancel" },
                    { 22, "Reviews", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "View reviews", true, null, "reviews.read" },
                    { 23, "Reviews", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Write reviews", true, null, "reviews.create" },
                    { 24, "Reviews", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Edit own reviews", true, null, "reviews.update" },
                    { 25, "Reviews", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Delete reviews", true, null, "reviews.delete" },
                    { 26, "Labs", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "View lab information", true, null, "labs.read" },
                    { 27, "Labs", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Create lab records", true, null, "labs.create" },
                    { 28, "Labs", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Update lab records", true, null, "labs.update" },
                    { 29, "Labs", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Delete lab records", true, null, "labs.delete" },
                    { 30, "Stores", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "View store information", true, null, "stores.read" },
                    { 31, "Stores", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Create store listings", true, null, "stores.create" },
                    { 32, "Stores", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Update store listings", true, null, "stores.update" },
                    { 33, "Stores", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Delete store listings", true, null, "stores.delete" },
                    { 34, "Admin", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Full admin access - bypasses all checks", true, null, "admin.full" },
                    { 35, "Admin", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "User management", true, null, "admin.users" },
                    { 36, "Admin", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Role management", true, null, "admin.roles" },
                    { 37, "Admin", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "View reports and analytics", true, null, "admin.reports" }
                });

            migrationBuilder.InsertData(
                table: "roles",
                columns: new[] { "role_id", "created_date", "description", "is_active", "modified_date", "name" },
                values: new object[,]
                {
                    { 1, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Full system administrator", true, null, "Admin" },
                    { 2, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Veterinarian user", true, null, "Vet" },
                    { 3, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Pet owner / customer", true, null, "PetOwner" },
                    { 4, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Laboratory technician", true, null, "LabTechnician" },
                    { 5, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Store / pharmacy manager", true, null, "StoreManager" }
                });

            migrationBuilder.InsertData(
                table: "role_permissions",
                columns: new[] { "permission_id", "role_id" },
                values: new object[,]
                {
                    { 1, 1 },
                    { 2, 1 },
                    { 3, 1 },
                    { 4, 1 },
                    { 5, 1 },
                    { 6, 1 },
                    { 7, 1 },
                    { 8, 1 },
                    { 9, 1 },
                    { 10, 1 },
                    { 11, 1 },
                    { 12, 1 },
                    { 13, 1 },
                    { 14, 1 },
                    { 15, 1 },
                    { 16, 1 },
                    { 17, 1 },
                    { 18, 1 },
                    { 19, 1 },
                    { 20, 1 },
                    { 21, 1 },
                    { 22, 1 },
                    { 23, 1 },
                    { 24, 1 },
                    { 25, 1 },
                    { 26, 1 },
                    { 27, 1 },
                    { 28, 1 },
                    { 29, 1 },
                    { 30, 1 },
                    { 31, 1 },
                    { 32, 1 },
                    { 33, 1 },
                    { 34, 1 },
                    { 35, 1 },
                    { 36, 1 },
                    { 37, 1 },
                    { 5, 2 },
                    { 9, 2 },
                    { 11, 2 },
                    { 14, 2 },
                    { 16, 2 },
                    { 22, 2 },
                    { 26, 2 },
                    { 1, 3 },
                    { 3, 3 },
                    { 5, 3 },
                    { 6, 3 },
                    { 7, 3 },
                    { 9, 3 },
                    { 14, 3 },
                    { 15, 3 },
                    { 17, 3 },
                    { 18, 3 },
                    { 19, 3 },
                    { 21, 3 },
                    { 22, 3 },
                    { 23, 3 },
                    { 24, 3 },
                    { 26, 3 },
                    { 30, 3 },
                    { 5, 4 },
                    { 14, 4 },
                    { 22, 4 },
                    { 26, 4 },
                    { 27, 4 },
                    { 28, 4 },
                    { 18, 5 },
                    { 20, 5 },
                    { 22, 5 },
                    { 30, 5 },
                    { 31, 5 },
                    { 32, 5 },
                    { 33, 5 }
                });

            migrationBuilder.CreateIndex(
                name: "ix_education_qualifications_vet_id",
                table: "education_qualifications",
                column: "vet_id");

            migrationBuilder.CreateIndex(
                name: "ix_inventories_medicine_id",
                table: "inventories",
                column: "medicine_id");

            migrationBuilder.CreateIndex(
                name: "ix_inventories_quantity",
                table: "inventories",
                column: "quantity");

            migrationBuilder.CreateIndex(
                name: "ix_inventories_store_id",
                table: "inventories",
                column: "store_id");

            migrationBuilder.CreateIndex(
                name: "ix_inventories_store_id_medicine_id",
                table: "inventories",
                columns: new[] { "store_id", "medicine_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_lab_appointment_tests_lab_appointment_id_lab_test_id",
                table: "lab_appointment_tests",
                columns: new[] { "lab_appointment_id", "lab_test_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_lab_appointment_tests_lab_test_id",
                table: "lab_appointment_tests",
                column: "lab_test_id");

            migrationBuilder.CreateIndex(
                name: "ix_lab_appointments_appointment_date_time",
                table: "lab_appointments",
                column: "appointment_date_time");

            migrationBuilder.CreateIndex(
                name: "ix_lab_appointments_lab_id_status_appointment_date_time",
                table: "lab_appointments",
                columns: new[] { "lab_id", "status", "appointment_date_time" })
                .Annotation("Npgsql:IndexInclude", new[] { "pet_id", "notes" });

            migrationBuilder.CreateIndex(
                name: "ix_lab_appointments_pet_id",
                table: "lab_appointments",
                column: "pet_id");

            migrationBuilder.CreateIndex(
                name: "ix_lab_appointments_pet_owner_id_appointment_date_time",
                table: "lab_appointments",
                columns: new[] { "pet_owner_id", "appointment_date_time" });

            migrationBuilder.CreateIndex(
                name: "ix_lab_appointments_status",
                table: "lab_appointments",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ix_lab_payments_lab_appointment_id",
                table: "lab_payments",
                column: "lab_appointment_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_lab_payments_lab_id",
                table: "lab_payments",
                column: "lab_id");

            migrationBuilder.CreateIndex(
                name: "ix_lab_payments_payment_date_time",
                table: "lab_payments",
                column: "payment_date_time");

            migrationBuilder.CreateIndex(
                name: "ix_lab_payments_pet_owner_id",
                table: "lab_payments",
                column: "pet_owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_lab_payments_transaction_id",
                table: "lab_payments",
                column: "transaction_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_lab_reviews_lab_appointment_id",
                table: "lab_reviews",
                column: "lab_appointment_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_lab_reviews_lab_id",
                table: "lab_reviews",
                column: "lab_id");

            migrationBuilder.CreateIndex(
                name: "ix_lab_reviews_lab_id_rating",
                table: "lab_reviews",
                columns: new[] { "lab_id", "rating" });

            migrationBuilder.CreateIndex(
                name: "ix_lab_reviews_pet_owner_id",
                table: "lab_reviews",
                column: "pet_owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_lab_reviews_rating",
                table: "lab_reviews",
                column: "rating");

            migrationBuilder.CreateIndex(
                name: "ix_lab_reviews_review_date_time",
                table: "lab_reviews",
                column: "review_date_time");

            migrationBuilder.CreateIndex(
                name: "ix_lab_tests_lab_test_name",
                table: "lab_tests",
                column: "lab_test_name");

            migrationBuilder.CreateIndex(
                name: "ix_lab_tests_lab_test_type",
                table: "lab_tests",
                column: "lab_test_type");

            migrationBuilder.CreateIndex(
                name: "ix_labs_contact_number",
                table: "labs",
                column: "contact_number",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_labs_is_active",
                table: "labs",
                column: "is_active");

            migrationBuilder.CreateIndex(
                name: "ix_labs_is_active_specialization",
                table: "labs",
                columns: new[] { "is_active", "specialization" });

            migrationBuilder.CreateIndex(
                name: "ix_medical_records_pet_id_record_date",
                table: "medical_records",
                columns: new[] { "pet_id", "record_date" });

            migrationBuilder.CreateIndex(
                name: "ix_medical_records_pet_id_record_type",
                table: "medical_records",
                columns: new[] { "pet_id", "record_type" })
                .Annotation("Npgsql:IndexInclude", new[] { "record_date", "diagnosis" });

            migrationBuilder.CreateIndex(
                name: "ix_medical_records_pet_owner_id",
                table: "medical_records",
                column: "pet_owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_medical_records_record_type",
                table: "medical_records",
                column: "record_type");

            migrationBuilder.CreateIndex(
                name: "ix_medical_records_vet_id",
                table: "medical_records",
                column: "vet_id");

            migrationBuilder.CreateIndex(
                name: "ix_medicine_order_details_medicine_id",
                table: "medicine_order_details",
                column: "medicine_id");

            migrationBuilder.CreateIndex(
                name: "ix_medicine_order_details_medicine_order_id",
                table: "medicine_order_details",
                column: "medicine_order_id");

            migrationBuilder.CreateIndex(
                name: "ix_medicine_orders_order_date_time",
                table: "medicine_orders",
                column: "order_date_time");

            migrationBuilder.CreateIndex(
                name: "ix_medicine_orders_pet_owner_id",
                table: "medicine_orders",
                column: "pet_owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_medicine_orders_status",
                table: "medicine_orders",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ix_medicine_orders_store_id_status_order_date_time",
                table: "medicine_orders",
                columns: new[] { "store_id", "status", "order_date_time" });

            migrationBuilder.CreateIndex(
                name: "ix_medicine_types_type_name",
                table: "medicine_types",
                column: "type_name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_medicines_is_active",
                table: "medicines",
                column: "is_active");

            migrationBuilder.CreateIndex(
                name: "ix_medicines_is_active_medicine_type_id",
                table: "medicines",
                columns: new[] { "is_active", "medicine_type_id" });

            migrationBuilder.CreateIndex(
                name: "ix_medicines_medicine_name",
                table: "medicines",
                column: "medicine_name");

            migrationBuilder.CreateIndex(
                name: "ix_medicines_medicine_type_id",
                table: "medicines",
                column: "medicine_type_id");

            migrationBuilder.CreateIndex(
                name: "ix_permissions_name",
                table: "permissions",
                column: "name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_pet_owners_contact_number",
                table: "pet_owners",
                column: "contact_number",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_pet_owners_email",
                table: "pet_owners",
                column: "email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_pet_owners_is_active_registration_date",
                table: "pet_owners",
                columns: new[] { "is_active", "registration_date" });

            migrationBuilder.CreateIndex(
                name: "ix_pet_owners_registration_date",
                table: "pet_owners",
                column: "registration_date");

            migrationBuilder.CreateIndex(
                name: "ix_pets_pet_owner_id",
                table: "pets",
                column: "pet_owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_pets_pet_owner_id_is_active",
                table: "pets",
                columns: new[] { "pet_owner_id", "is_active" });

            migrationBuilder.CreateIndex(
                name: "ix_pets_registration_date",
                table: "pets",
                column: "registration_date");

            migrationBuilder.CreateIndex(
                name: "ix_pets_species",
                table: "pets",
                column: "species");

            migrationBuilder.CreateIndex(
                name: "ix_refresh_tokens_token",
                table: "refresh_tokens",
                column: "token");

            migrationBuilder.CreateIndex(
                name: "ix_refresh_tokens_user_id",
                table: "refresh_tokens",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_role_permissions_permission_id",
                table: "role_permissions",
                column: "permission_id");

            migrationBuilder.CreateIndex(
                name: "ix_roles_name",
                table: "roles",
                column: "name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_services_vet_id_service_type",
                table: "services",
                columns: new[] { "vet_id", "service_type" });

            migrationBuilder.CreateIndex(
                name: "ix_store_payments_medicine_order_id",
                table: "store_payments",
                column: "medicine_order_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_store_payments_payment_date_time",
                table: "store_payments",
                column: "payment_date_time");

            migrationBuilder.CreateIndex(
                name: "ix_store_payments_pet_owner_id",
                table: "store_payments",
                column: "pet_owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_store_payments_store_id",
                table: "store_payments",
                column: "store_id");

            migrationBuilder.CreateIndex(
                name: "ix_store_payments_transaction_id",
                table: "store_payments",
                column: "transaction_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_store_reviews_medicine_order_id",
                table: "store_reviews",
                column: "medicine_order_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_store_reviews_pet_owner_id",
                table: "store_reviews",
                column: "pet_owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_store_reviews_rating",
                table: "store_reviews",
                column: "rating");

            migrationBuilder.CreateIndex(
                name: "ix_store_reviews_review_date_time",
                table: "store_reviews",
                column: "review_date_time");

            migrationBuilder.CreateIndex(
                name: "ix_store_reviews_store_id",
                table: "store_reviews",
                column: "store_id");

            migrationBuilder.CreateIndex(
                name: "ix_store_reviews_store_id_rating",
                table: "store_reviews",
                columns: new[] { "store_id", "rating" });

            migrationBuilder.CreateIndex(
                name: "ix_stores_contact_number",
                table: "stores",
                column: "contact_number",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_stores_store_name",
                table: "stores",
                column: "store_name");

            migrationBuilder.CreateIndex(
                name: "ix_user_roles_role_id",
                table: "user_roles",
                column: "role_id");

            migrationBuilder.CreateIndex(
                name: "ix_users_email",
                table: "users",
                column: "email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_users_lab_id",
                table: "users",
                column: "lab_id");

            migrationBuilder.CreateIndex(
                name: "ix_users_pet_owner_id",
                table: "users",
                column: "pet_owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_users_store_id",
                table: "users",
                column: "store_id");

            migrationBuilder.CreateIndex(
                name: "ix_users_vet_id",
                table: "users",
                column: "vet_id");

            migrationBuilder.CreateIndex(
                name: "ix_vet_appointments_appointment_date_time",
                table: "vet_appointments",
                column: "appointment_date_time");

            migrationBuilder.CreateIndex(
                name: "ix_vet_appointments_pet_id",
                table: "vet_appointments",
                column: "pet_id");

            migrationBuilder.CreateIndex(
                name: "ix_vet_appointments_pet_owner_id",
                table: "vet_appointments",
                column: "pet_owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_vet_appointments_status",
                table: "vet_appointments",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ix_vet_appointments_status_appointment_date_time",
                table: "vet_appointments",
                columns: new[] { "status", "appointment_date_time" })
                .Annotation("Npgsql:IndexInclude", new[] { "vet_id", "pet_id", "reason" });

            migrationBuilder.CreateIndex(
                name: "ix_vet_appointments_vet_id",
                table: "vet_appointments",
                column: "vet_id");

            migrationBuilder.CreateIndex(
                name: "ix_vet_appointments_vet_id_appointment_date_time",
                table: "vet_appointments",
                columns: new[] { "vet_id", "appointment_date_time" },
                unique: true,
                filter: "status IN ('Pending', 'Confirmed')");

            migrationBuilder.CreateIndex(
                name: "ix_vet_appointments_vet_id_appointment_date_time_status",
                table: "vet_appointments",
                columns: new[] { "vet_id", "appointment_date_time", "status" });

            migrationBuilder.CreateIndex(
                name: "ix_vet_availabilities_vet_id_day_of_week_start_time",
                table: "vet_availabilities",
                columns: new[] { "vet_id", "day_of_week", "start_time" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_vet_payments_payment_date_time",
                table: "vet_payments",
                column: "payment_date_time");

            migrationBuilder.CreateIndex(
                name: "ix_vet_payments_pet_owner_id",
                table: "vet_payments",
                column: "pet_owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_vet_payments_transaction_id",
                table: "vet_payments",
                column: "transaction_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_vet_payments_vet_appointment_id",
                table: "vet_payments",
                column: "vet_appointment_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_vet_payments_vet_id",
                table: "vet_payments",
                column: "vet_id");

            migrationBuilder.CreateIndex(
                name: "ix_vet_reviews_pet_owner_id",
                table: "vet_reviews",
                column: "pet_owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_vet_reviews_rating",
                table: "vet_reviews",
                column: "rating");

            migrationBuilder.CreateIndex(
                name: "ix_vet_reviews_review_date_time",
                table: "vet_reviews",
                column: "review_date_time");

            migrationBuilder.CreateIndex(
                name: "ix_vet_reviews_vet_appointment_id",
                table: "vet_reviews",
                column: "vet_appointment_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_vet_reviews_vet_id",
                table: "vet_reviews",
                column: "vet_id");

            migrationBuilder.CreateIndex(
                name: "ix_vet_reviews_vet_id_rating",
                table: "vet_reviews",
                columns: new[] { "vet_id", "rating" });

            migrationBuilder.CreateIndex(
                name: "ix_vets_contact_number",
                table: "vets",
                column: "contact_number",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_vets_is_active_specialization",
                table: "vets",
                columns: new[] { "is_active", "specialization" });

            migrationBuilder.CreateIndex(
                name: "ix_vets_specialization",
                table: "vets",
                column: "specialization");

            migrationBuilder.CreateIndex(
                name: "ix_vets_years_of_experience",
                table: "vets",
                column: "years_of_experience");

            migrationBuilder.CreateIndex(
                name: "ix_wallet_transactions_pet_owner_id_created_at",
                table: "wallet_transactions",
                columns: new[] { "pet_owner_id", "created_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "education_qualifications");

            migrationBuilder.DropTable(
                name: "inventories");

            migrationBuilder.DropTable(
                name: "lab_appointment_tests");

            migrationBuilder.DropTable(
                name: "lab_payments");

            migrationBuilder.DropTable(
                name: "lab_reviews");

            migrationBuilder.DropTable(
                name: "medical_records");

            migrationBuilder.DropTable(
                name: "medicine_order_details");

            migrationBuilder.DropTable(
                name: "refresh_tokens");

            migrationBuilder.DropTable(
                name: "role_permissions");

            migrationBuilder.DropTable(
                name: "services");

            migrationBuilder.DropTable(
                name: "store_payments");

            migrationBuilder.DropTable(
                name: "store_reviews");

            migrationBuilder.DropTable(
                name: "user_roles");

            migrationBuilder.DropTable(
                name: "vet_availabilities");

            migrationBuilder.DropTable(
                name: "vet_payments");

            migrationBuilder.DropTable(
                name: "vet_reviews");

            migrationBuilder.DropTable(
                name: "wallet_transactions");

            migrationBuilder.DropTable(
                name: "lab_tests");

            migrationBuilder.DropTable(
                name: "lab_appointments");

            migrationBuilder.DropTable(
                name: "medicines");

            migrationBuilder.DropTable(
                name: "permissions");

            migrationBuilder.DropTable(
                name: "medicine_orders");

            migrationBuilder.DropTable(
                name: "roles");

            migrationBuilder.DropTable(
                name: "users");

            migrationBuilder.DropTable(
                name: "vet_appointments");

            migrationBuilder.DropTable(
                name: "medicine_types");

            migrationBuilder.DropTable(
                name: "labs");

            migrationBuilder.DropTable(
                name: "stores");

            migrationBuilder.DropTable(
                name: "pets");

            migrationBuilder.DropTable(
                name: "vets");

            migrationBuilder.DropTable(
                name: "pet_owners");
        }
    }
}
