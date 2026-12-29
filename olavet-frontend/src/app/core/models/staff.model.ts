export type StaffRole = 'Vet' | 'LabTechnician' | 'StoreManager';

/** GET /staff */
export interface StaffAccount {
  userId: number;
  email: string;
  firstName: string;
  lastName: string;
  role: StaffRole;
  /** The vet, lab or pharmacy the account belongs to. */
  entityId: number;
  entityName: string;
  /** False: the account can't sign in. */
  isActive: boolean;
  lastLoginDate?: string | null;
  /** Vets only: visits still pending or confirmed. Deactivating keeps them. */
  upcomingVisits: number;
}

/** POST /auth/create-staff-account */
export interface CreateStaffAccountRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  role: StaffRole;
  entityId: number;
}
