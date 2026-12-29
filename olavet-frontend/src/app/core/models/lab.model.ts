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

/** GET /labs/{id}/test-settings: a catalogue test and what the lab decided about it. */
export interface LabTestSetting {
  labTestId: number;
  labTestName: string;
  labTestType?: string | null;
  isOffered: boolean;
  listPrice: number;
  /** The lab's own fee before its discount; null when it uses the list price. */
  fee?: number | null;
  /** What an owner pays, after the lab's discount. */
  price: number;
}

/** PUT /labs/{id}/test-settings/{testId} */
export interface UpdateLabTestSettingRequest {
  isOffered: boolean;
  fee: number | null;
}
