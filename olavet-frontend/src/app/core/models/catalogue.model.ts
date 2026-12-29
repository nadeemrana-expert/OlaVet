/** GET /catalogue/medicines: a medicine as the admin manages it. */
export interface CatalogueMedicine {
  medicineId: number;
  medicineName: string;
  mg?: number | null;
  /** What pharmacies charge unless they set their own price. */
  price: number;
  medicineTypeId?: number | null;
  medicineType?: string | null;
  manufacturer?: string | null;
  description?: string | null;
  requiresPrescription: boolean;
  /** False once retired: no pharmacy can sell it, past orders keep it. */
  isActive: boolean;
}

/** POST and PUT /catalogue/medicines; PUT replaces every field. */
export type SaveMedicineRequest = Omit<CatalogueMedicine, 'medicineId' | 'medicineType'>;

export interface MedicineType {
  medicineTypeId: number;
  typeName: string;
}

/** GET /catalogue/lab-tests: a lab test as the admin manages it. */
export interface CatalogueLabTest {
  labTestId: number;
  labTestName: string;
  labTestType?: string | null;
  labTestDescription?: string | null;
  /** What labs charge, before their discount, unless they set their own fee. */
  testFee: number;
  turnaroundTimeHours?: number | null;
  isActive: boolean;
}

/** POST and PUT /catalogue/lab-tests; PUT replaces every field. */
export type SaveLabTestRequest = Omit<CatalogueLabTest, 'labTestId'>;
