import { StaffAccount, StaffRole } from '../../core/models';

/** Whom an account can be for. */
export const STAFF_ROLES: readonly { value: StaffRole; label: string; which: string }[] = [
  { value: 'Vet', label: 'Vet', which: 'Which vet?' },
  { value: 'LabTechnician', label: 'Lab technician', which: 'Which lab?' },
  { value: 'StoreManager', label: 'Pharmacy manager', which: 'Which pharmacy?' },
];

export const staffName = ({ firstName, lastName }: StaffAccount): string =>
  `${firstName} ${lastName}`;
