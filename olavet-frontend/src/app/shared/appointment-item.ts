import {
  AppointmentStatus,
  LabAppointmentSummary,
  PagedResult,
  VetAppointment,
} from '../core/models';
import { address, unbroken } from './text';

/** A vet visit or a lab visit, as every list shows it. */
export interface AppointmentItem {
  kind: 'vet' | 'lab';
  id: number;
  link: (string | number)[];
  at: string;
  status: AppointmentStatus;
  petId: number;
  petName: string;
  petSpecies: string;
  petColor?: string | null;
  ownerName: string;
  /** The vet's or lab's name, and their address. */
  provider: string;
  location?: string | null;
  /** What it is for: the owner's words, or the tests. */
  what: string;
  /** Anything else the owner said when booking, and why it was refused or called off. */
  notes?: string | null;
  byVideo: boolean;
  /** Lab tests that have no result yet. */
  resultsMissing: number;
}

export function appointmentItem(a: VetAppointment | LabAppointmentSummary): AppointmentItem {
  const shared = {
    at: a.appointmentDateTime,
    status: a.status,
    petId: a.petId,
    petName: a.petName,
    petSpecies: a.petSpecies,
    petColor: a.petColor,
    ownerName: a.ownerName,
    location: a.location && address(a.location),
    notes: a.notes,
  };
  return 'vetAppointmentId' in a
    ? {
        ...shared,
        kind: 'vet',
        id: a.vetAppointmentId,
        link: ['/appointments', a.vetAppointmentId],
        provider: a.vetName,
        what: a.reason || 'Vet visit',
        byVideo: a.appointmentType === 'Video',
        resultsMissing: 0,
      }
    : {
        ...shared,
        kind: 'lab',
        id: a.labAppointmentId,
        link: ['/appointments', 'lab', a.labAppointmentId],
        provider: a.labName,
        what: a.tests.map((t) => unbroken(t.testName)).join(', ') || 'Lab tests',
        byVideo: false,
        resultsMissing: a.tests.filter((t) => !t.testResult && !t.resultFile).length,
      };
}

/** A page of either kind, for `.pipe(map(asItems))`. */
export const asItems = (
  page: PagedResult<VetAppointment | LabAppointmentSummary>,
): PagedResult<AppointmentItem> => ({ ...page, items: page.items.map(appointmentItem) });

/** Nobody has said yet how it ended. */
export const isOpen = ({ status }: AppointmentItem): boolean =>
  status === 'Pending' || status === 'Confirmed';

const AN_HOUR = 3_600_000;

/** Over: done, or its hour has passed (a visit that has just begun is not). */
export const isOver = (item: AppointmentItem, now: Date): boolean =>
  ['Completed', 'NoShow'].includes(item.status) || Date.parse(item.at) + AN_HOUR < +now;
