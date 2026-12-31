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
  /** False: closed. It takes no new visits. */
  isActive: boolean;
  averageRating: number;
  reviewCount: number;
  /** For admins, of one lab: visits from today on that are booked and paid for. */
  upcomingVisits?: number | null;
}

/** POST /labs, PUT /labs/{id} (admins only). */
export interface SaveLabRequest {
  labName: string;
  specialization: string;
  labAddress: string;
  contactNumber: string;
  discount: number;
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
