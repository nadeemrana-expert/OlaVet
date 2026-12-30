// =============================================
// Pet Owner models — maps to OlaVet.Application.DTOs.PetOwner
// =============================================

export interface PetOwner {
  petOwnerId: number;
  ownerName: string;
  email: string;
  contactNumber: string;
  homeAddress?: string;
  /** ISO date (yyyy-MM-dd). */
  dateOfBirth?: string;
  /** Derived by the API from dateOfBirth. */
  age?: number;
  gender?: string;
  /** Null in the owner list and search unless you are an admin. */
  wallet?: number | null;
  isActive: boolean;
  createdDate: string;
}

export interface CreatePetOwnerRequest {
  ownerName: string;
  email: string;
  contactNumber: string;
  homeAddress?: string;
  /** ISO date (yyyy-MM-dd). The API derives `age` from it. */
  dateOfBirth?: string;
  gender?: string;
  initialWalletBalance: number;
}

/** PUT replaces the owner's details: send every field. */
export interface UpdatePetOwnerRequest {
  ownerName: string;
  email: string;
  contactNumber: string;
  homeAddress?: string;
  /** ISO date (yyyy-MM-dd). The API derives `age` from it. */
  dateOfBirth?: string;
  gender?: string;
}

/** POST /petowners/{id}/add-funds (admin only) */
export interface AddFundsRequest {
  amount: number;
  reference?: string;
}

export interface WalletBalance {
  wallet: number;
}

/** One line of the wallet ledger. */
export interface WalletTransaction {
  walletTransactionId: number;
  type: 'TopUp' | 'Payment' | 'Refund';
  /** Signed: negative for payments. */
  amount: number;
  balanceAfter: number;
  reference?: string | null;
  createdAt: string;
}
