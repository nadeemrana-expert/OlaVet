// =============================================
// Vet models — mirror OlaVet.Application.DTOs.Vet
// =============================================

/** A vet with their rating, as returned by every list and lookup. */
export interface Vet {
  vetId: number;
  vetName: string;
  specialization?: string;
  clinicLocation?: string;
  fee: number;
  contactNumber: string;
  email?: string;
  yearsOfExperience?: number;
  licenseNumber?: string;
  isActive: boolean;
  /** False once the vet's account is deactivated; only admins still get such vets in lists. */
  takesBookings: boolean;
  /** 0 when the vet has no reviews yet. */
  averageRating: number;
  reviewCount: number;
  /** Their first free slot in the next two weeks; null when they have none. */
  nextAvailableAt?: string | null;
}

/** GET /vets: which ones to list, and in what order. */
export interface VetQuery {
  page?: number;
  pageSize?: number;
  /** Part of the name, specialization or clinic's address. */
  search?: string;
  /** One of GET /vets/specializations. */
  specialization?: string;
  sort?: 'name' | 'rating' | 'fee' | 'experience';
}

/** GET /vets/{id}/details */
export interface VetDetails extends Vet {
  qualifications: Qualification[];
  services: VetServiceOffering[];
  availability: Availability[];
}

export interface Qualification {
  qualificationName: string;
  institute?: string;
  yearOfDegree?: number;
}

/** A service a vet offers (named so it doesn't clash with the Angular VetService class). */
export interface VetServiceOffering {
  serviceType: string;
  serviceDescription?: string;
  serviceFee?: number;
}

export const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;
export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export interface Availability {
  /** e.g. "Monday" */
  dayOfWeek: DayOfWeek;
  /** "HH:mm", clinic local time */
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
}

export interface CreateVetRequest {
  vetName: string;
  specialization?: string;
  clinicLocation?: string;
  fee: number;
  contactNumber: string;
  email?: string;
  yearsOfExperience?: number;
  licenseNumber?: string;
}

/**
 * PUT /vets/{id}/availability: the vet's whole weekly timetable (the vet themselves or an admin). Windows on
 * the same day must not overlap; each must fit at least one slot of 10–240 minutes; at most 28 a week.
 */
export interface ReplaceAvailabilityRequest {
  windows: Availability[];
}

/** PUT replaces the vet's profile: send every field. */
export type UpdateVetRequest = CreateVetRequest;
