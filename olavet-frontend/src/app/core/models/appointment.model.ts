import { Review } from './review.model';
import { StoredFileInfo } from './medical-record.model';

/** Mirrors OlaVet.Domain.Enums; the API sends and accepts enum names. */
export type AppointmentType = 'Clinic' | 'Video';
export const APPOINTMENT_STATUSES = [
  'Pending',
  'Confirmed',
  'Completed',
  'Cancelled',
  'Rejected',
  'NoShow',
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export type OrderStatus = 'Pending' | 'Confirmed' | 'Dispatched' | 'Delivered' | 'Cancelled';

// =============================================
// Appointment models — mirror OlaVet.Application.DTOs.Appointment.
// Instants (appointmentDateTime, createdDate, ...) are ISO-8601 UTC strings ending in "Z".
// =============================================

export interface VetAppointment {
  vetAppointmentId: number;
  appointmentDateTime: string;
  appointmentType: AppointmentType;
  status: AppointmentStatus;
  reason?: string | null;
  notes?: string | null;
  petId: number;
  petName: string;
  petSpecies: string;
  petColor?: string | null;
  petOwnerId: number;
  ownerName: string;
  vetId: number;
  vetName: string;
  /** Where it takes place: the clinic's address. */
  location?: string | null;
  /** The vet's consultation fee. */
  fee: number;
  createdDate: string;
  completedDate?: string | null;
  /** Paid from the wallet at booking; absent for bookings from before payments existed. */
  payment?: PaymentInfo | null;
  /** The owner's review (detail only), once completed and reviewed. */
  review?: Review | null;
}

/** GET /appointments/vet and /appointments/lab: which ones to list. */
export interface AppointmentQuery {
  page?: number;
  pageSize?: number;
  /**
   * `upcoming`: pending or confirmed, from the start of today, soonest first. `history`: all the others, newest
   * first. `fromToday`: an agenda, which is upcoming with what is done today. Without it, everything, newest first.
   */
  when?: 'upcoming' | 'history' | 'fromToday';
  status?: AppointmentStatus;
  petId?: number;
  /** Vet visits only. */
  vetId?: number;
  /** Part of the pet's, owner's, vet's or lab's name. */
  search?: string;
}

/** What was paid for an appointment or order. */
export interface PaymentInfo {
  amount: number;
  paidAt: string;
  paymentMethod: string;
  transactionId?: string | null;
  /** Set when the amount went back to the wallet (rejected or cancelled). */
  refundedAt?: string | null;
}

/** A lab appointment as listed. */
export interface LabAppointmentSummary {
  labAppointmentId: number;
  appointmentDateTime: string;
  status: AppointmentStatus;
  notes?: string | null;
  petId: number;
  petName: string;
  petSpecies: string;
  petColor?: string | null;
  petOwnerId: number;
  ownerName: string;
  labId: number;
  labName: string;
  /** Where it takes place: the lab's address. */
  location?: string | null;
  tests: LabAppointmentTest[];
  totalFee: number;
}

export interface LabAppointment extends LabAppointmentSummary {
  createdDate: string;
  completedDate?: string | null;
  payment?: PaymentInfo | null;
  review?: Review | null;
}

/** PATCH /appointments/{vet|lab}/{id}/status */
export interface UpdateAppointmentStatusRequest {
  status: AppointmentStatus;
  /** Added to the appointment's notes, e.g. why it was rejected. */
  notes?: string;
}

export interface LabAppointmentTest {
  labAppointmentTestId: number;
  labTestId: number;
  testName: string;
  /** The fee when booked, after the lab's discount. */
  fee: number;
  testResult?: string | null;
  resultDate?: string | null;
  /** The lab's report file, if it uploaded one. */
  resultFile?: StoredFileInfo | null;
}

export interface CreateVetAppointmentRequest {
  petId: number;
  petOwnerId: number;
  vetId: number;
  appointmentType: AppointmentType;
  /** ISO-8601 instant with offset, e.g. 2026-01-05T05:00:00.000Z; must start one of the vet's slots. */
  appointmentDateTime: string;
  reason?: string;
  notes?: string;
  /** What the page showed. The API answers 409 when it costs something else by now. */
  expectedTotal: number;
}

export interface CreateLabAppointmentRequest {
  petId: number;
  petOwnerId: number;
  labId: number;
  appointmentDateTime: string;
  notes?: string;
  testIds: number[];
  /** What the page showed. The API answers 409 when it costs something else by now. */
  expectedTotal: number;
}

/** PUT /appointments/lab/{id}/tests/{testId}/result */
export interface RecordLabResultRequest {
  testResult: string;
}

/** A test from the catalogue; price is the given lab's (its discount applied). */
export interface LabTestOption {
  labTestId: number;
  labTestName: string;
  labTestType?: string | null;
  labTestDescription?: string | null;
  listPrice: number;
  price: number;
  turnaroundTimeHours?: number | null;
}

/** One slot of a vet's day (UTC instants). */
export interface TimeSlot {
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}
