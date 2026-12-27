// =============================================
// Pet models — mirror OlaVet.Application.DTOs.Pet (the API's JSON contract)
// =============================================

export interface Pet {
  petId: number;
  petOwnerId: number;
  name: string;
  species: string;
  breed?: string;
  /** ISO date (yyyy-MM-dd). */
  dateOfBirth?: string;
  /** Derived by the API from dateOfBirth. */
  age?: number;
  petWeight?: number;
  color?: string;
  gender?: string;
  isActive: boolean;
  createdDate: string;
}

export interface PetOwnerContact {
  petOwnerId: number;
  ownerName: string;
  email: string;
  contactNumber: string;
}

/** GET /pets/{id}/with-owner */
export interface PetWithOwner extends Pet {
  owner?: PetOwnerContact;
}

export interface MedicalRecordEntry {
  recordId: number;
  recordDate: string;
  recordType: string;
  diagnosis?: string;
  treatmentDescription?: string;
  vetName?: string;
}

/** GET /pets/{id}/medical-history */
export interface PetMedicalHistory {
  petId: number;
  name: string;
  species: string;
  breed?: string;
  medicalRecords: MedicalRecordEntry[];
}

export interface CreatePetRequest {
  petOwnerId: number;
  name: string;
  species: string;
  breed?: string;
  /** ISO date (yyyy-MM-dd). The API derives `age` from it. */
  dateOfBirth?: string;
  petWeight?: number;
  color?: string;
  gender?: string;
}

/** PUT replaces the pet's details: send every field. */
export interface UpdatePetRequest {
  name: string;
  species: string;
  breed?: string;
  dateOfBirth?: string;
  petWeight?: number;
  color?: string;
  gender?: string;
}
