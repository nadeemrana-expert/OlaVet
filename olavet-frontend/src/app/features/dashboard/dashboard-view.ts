import {
  DashboardStats,
  LabAppointmentSummary,
  MedicineOrderSummary,
  VetAppointment,
} from '../../core/models';
import { RoleNames } from '../../core/constants/permissions';

/** What a role's dashboard shows, in that role's words. A panel without a title isn't shown (or loaded). */
export interface DashboardView {
  subtitle: string;
  reviews: string;
  upNext?: string;
  upNextEmpty?: string;
  appointments?: string;
  species?: string;
}

export interface DashboardCard {
  icon: string;
  label: string;
  value: number;
  color: string;
  money?: boolean;
  link?: string;
}

/** One line of "up next": an appointment to turn up for, or an order to handle. */
export interface UpNextItem {
  when: string;
  what: string;
  status: string;
  link: (string | number)[];
}

const VIEWS: Record<string, DashboardView> = {
  [RoleNames.Admin]: {
    subtitle: 'The whole clinic at a glance',
    reviews: 'Recent reviews',
    appointments: 'Appointments by status',
    species: 'Pets by species',
  },
  [RoleNames.Vet]: {
    subtitle: 'Your visits and patients',
    reviews: 'What owners say about you',
    upNext: 'Your next visits',
    upNextEmpty: 'No visits in the next two weeks.',
    appointments: 'Your visits by status',
    species: 'Your patients by species',
  },
  [RoleNames.LabTechnician]: {
    subtitle: "Your lab's appointments and tests",
    reviews: 'What owners say about your lab',
    upNext: 'Next at your lab',
    upNextEmpty: 'No appointments in the next two weeks.',
    appointments: "Your lab's appointments by status",
  },
  [RoleNames.StoreManager]: {
    subtitle: "Your pharmacy's orders and stock",
    reviews: 'What owners say about your pharmacy',
    upNext: 'Orders to handle',
    upNextEmpty: 'No orders are waiting.',
  },
  [RoleNames.PetOwner]: {
    subtitle: 'Your pets, appointments and orders',
    reviews: 'Reviews you have written',
    upNext: 'Coming up',
    upNextEmpty: 'Nothing booked in the next two weeks.',
    appointments: 'Your appointments by status',
  },
};

export function viewFor(role: string): DashboardView {
  return VIEWS[role] ?? { subtitle: '', reviews: 'Recent reviews' };
}

const BLUE = '#667eea';
const PURPLE = '#764ba2';
const GREEN = '#48bb78';
const ORANGE = '#ed8936';

export function cardsFor(stats: DashboardStats | null): DashboardCard[] {
  if (!stats) return [];
  const appointments = (stats.vetAppointments ?? 0) + (stats.labAppointments ?? 0);
  const card = (
    icon: string,
    label: string,
    value: number | undefined,
    color: string,
    link?: string,
  ): DashboardCard => ({ icon, label, value: value ?? 0, color, link });

  switch (stats.role) {
    case RoleNames.Admin:
      return [
        card('🐾', 'Pets', stats.pets, BLUE, '/pets'),
        card('👤', 'Pet owners', stats.petOwners, PURPLE, '/pet-owners'),
        card('👨‍⚕️', 'Veterinarians', stats.vets, GREEN, '/vets'),
        card('📅', 'Vet and lab appointments', appointments, ORANGE, '/appointments'),
      ];
    case RoleNames.PetOwner:
      return [
        card('🐾', 'My pets', stats.pets, BLUE, '/pets'),
        card('📅', 'Upcoming appointments', stats.upcomingAppointments, ORANGE, '/appointments'),
        card('📦', 'My orders', stats.medicineOrders, PURPLE, '/orders'),
        { ...card('💰', 'Wallet balance', stats.walletBalance, GREEN, '/wallet'), money: true },
      ];
    case RoleNames.Vet:
      return [
        card('📅', "Today's visits", stats.todayAppointments, BLUE, '/appointments'),
        card('🗓️', 'Visits in the last 7 days', stats.weekAppointments, ORANGE, '/appointments'),
        card('🐾', 'My patients', stats.totalPatients, PURPLE, '/pets'),
        card('📋', 'All my visits', stats.vetAppointments, GREEN, '/appointments'),
      ];
    case RoleNames.LabTechnician:
      return [
        card('⏳', 'Tests awaiting a result', stats.pendingTests, ORANGE, '/appointments'),
        card('✅', 'Tests with a result', stats.completedTests, GREEN),
        card('🔬', 'All appointments', stats.labAppointments, BLUE, '/appointments'),
      ];
    case RoleNames.StoreManager:
      return [
        card('⏳', 'Orders to confirm', stats.pendingOrders, ORANGE, '/orders'),
        card('📦', 'All orders', stats.medicineOrders, BLUE, '/orders'),
        card('💊', 'Medicines in stock', stats.medicines, GREEN, '/stores'),
      ];
    default:
      return [];
  }
}

/** The five earliest. */
export const soonest = (items: UpNextItem[]): UpNextItem[] =>
  [...items].sort((a, b) => a.when.localeCompare(b.when)).slice(0, 5);

// Owners know their own name and staff their own practice, so each sees the other side.
export const visitItem = (a: VetAppointment, role: string): UpNextItem => ({
  when: a.appointmentDateTime,
  what: `${a.petName} · ${role === RoleNames.PetOwner ? a.vetName : a.ownerName}`,
  status: a.status,
  link: ['/appointments', a.vetAppointmentId],
});

export const labItem = (a: LabAppointmentSummary, role: string): UpNextItem => ({
  when: a.appointmentDateTime,
  what: `${a.petName} · ${role === RoleNames.PetOwner ? a.labName : a.ownerName}`,
  status: a.status,
  link: ['/appointments', 'lab', a.labAppointmentId],
});

export const orderItem = (o: MedicineOrderSummary): UpNextItem => ({
  when: o.orderDateTime,
  what: `Order #${o.medicineOrderId} · ${o.owner?.ownerName ?? ''}`,
  status: o.status,
  link: ['/orders', o.medicineOrderId],
});
