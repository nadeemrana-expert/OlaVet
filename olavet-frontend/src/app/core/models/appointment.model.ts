/** Mirrors OlaVet.Domain.Enums; the API sends and accepts enum names. */
export type AppointmentType = 'Clinic' | 'Video';
export type AppointmentStatus =
  'Pending' | 'Confirmed' | 'Completed' | 'Cancelled' | 'Rejected' | 'NoShow';
import { Review } from './review.model';
import { StoredFileInfo } from './medical-record.model';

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
  petOwnerId: number;
  ownerName: string;
  vetId: number;
  vetName: string;
  /** The vet's consultation fee. */
  fee: number;
  createdDate: string;
  completedDate?: string | null;
  /** Paid from the wallet at booking; absent for bookings from before payments existed. */
  payment?: PaymentInfo | null;
  /** The owner's review (detail only), once completed and reviewed. */
  review?: Review | null;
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

/** A lab appointment as listed (without its tests). */
export interface LabAppointmentSummary {
  labAppointmentId: number;
  appointmentDateTime: string;
  status: AppointmentStatus;
  notes?: string | null;
  petId: number;
  petName: string;
  petOwnerId: number;
  ownerName: string;
  labId: number;
  labName: string;
}

export interface LabAppointment extends LabAppointmentSummary {
  tests: LabAppointmentTest[];
  totalFee: number;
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
}

export interface CreateLabAppointmentRequest {
  petId: number;
  petOwnerId: number;
  labId: number;
  appointmentDateTime: string;
  notes?: string;
  testIds: number[];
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
