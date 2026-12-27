// =============================================
// Lab models — mirror OlaVet.Application.DTOs.Lab
// =============================================

export interface Lab {
  labId: number;
  labName: string;
  labAddress?: string;
  contactNumber: string;
  specialization?: string;
  /** Percent off test fees. */
  discount: number;
  /** Typical wait for results, in hours. */
  waitTime?: number;
  /** Years in business. */
  experience?: number;
  isActive: boolean;
  averageRating: number;
  reviewCount: number;
}

/** @deprecated Every Lab now carries its rating. */
export type LabWithRating = Lab;

/** GET /labs/{id}/appointments — appointments are limited to those the caller may see. */
export interface LabDetails extends Lab {
  totalAppointments: number;
  appointments: LabAppointmentListItem[];
}

export interface LabAppointmentListItem {
  labAppointmentId: number;
  appointmentDateTime: string;
  status: string;
  petName?: string;
  ownerName?: string;
}
