/** An attachment's details; it is downloaded through the record (or lab test) it belongs to. */
export interface StoredFileInfo {
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export const MEDICAL_RECORD_TYPES = [
  'Prescription',
  'Report',
  'Invoice',
  'Vaccination',
  'Other',
] as const;
export type MedicalRecordType = (typeof MEDICAL_RECORD_TYPES)[number];

/** GET /medical-records/pet/{petId}, GET /medical-records/{id} */
export interface MedicalRecord {
  recordId: number;
  petId: number;
  petName: string;
  recordType: MedicalRecordType;
  recordDate: string;
  diagnosis?: string | null;
  treatmentDescription?: string | null;
  /** The vet who wrote it; null when the owner wrote it. */
  vetId?: number | null;
  vetName?: string | null;
  updatedAt?: string | null;
  attachment?: StoredFileInfo | null;
  /** Whether you may edit it and its attachment. */
  canEdit: boolean;
}

/** POST /medical-records */
export interface CreateMedicalRecordRequest {
  petId: number;
  recordType: MedicalRecordType;
  recordDate?: string;
  diagnosis?: string;
  treatmentDescription?: string;
}

/** PUT /medical-records/{id} */
export interface UpdateMedicalRecordRequest {
  recordType: MedicalRecordType;
  recordDate: string;
  diagnosis?: string;
  treatmentDescription?: string;
}

/** What the API accepts (it checks the content, not just the name). */
export const ACCEPTED_FILE_TYPES = '.pdf,.png,.jpg,.jpeg,.webp';
