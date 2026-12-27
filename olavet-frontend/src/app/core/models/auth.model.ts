// =============================================
// Auth models — maps to OlaVet.Application.DTOs.Auth
// =============================================

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  gdprConsent: boolean;
}

/** Login/register/refresh response. The refresh token is not here: it's an HttpOnly cookie. */
export interface AuthResponse {
  userId: number;
  email: string;
  firstName: string;
  lastName: string;
  accessToken: string;
  accessTokenExpiry: string;
  roles: string[];
  permissions: string[];
  /** The caller's own profile, by role; null (or absent) when not linked. */
  petOwnerId?: number | null;
  vetId?: number | null;
  labId?: number | null;
  storeId?: number | null;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}
