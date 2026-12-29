import {
  DashboardStats,
  LabAppointmentSummary,
  MedicineOrderSummary,
  VetAppointment,
} from '../../core/models';
import { RoleNames } from '../../core/constants/permissions';
import { IconName } from '../../shared/components/icon/icons';

/** What a role's dashboard shows, in that role's words. A panel without a title isn't shown (or loaded). */
export interface DashboardView {
  subtitle: string;
  reviews: string;
  upNext?: string;
  upNextEmpty?: string;
  appointments?: string;
  species?: string;
  /** What the role most often comes to do; the first is the main one. */
  actions?: DashboardAction[];
}

export interface DashboardAction {
  icon: IconName;
  label: string;
  link: string;
  query?: Record<string, string>;
}

export interface DashboardCard {
  label: string;
  value: number;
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
    actions: [
      { icon: 'calendar', label: 'Book a visit', link: '/appointments/new' },
      { icon: 'lab', label: 'Book lab tests', link: '/appointments/new', query: { kind: 'lab' } },
      { icon: 'pill', label: 'Order medicine', link: '/stores' },
    ],
  },
};

export function viewFor(role: string): DashboardView {
  return VIEWS[role] ?? { subtitle: '', reviews: 'Recent reviews' };
}

export function cardsFor(stats: DashboardStats | null): DashboardCard[] {
  if (!stats) return [];
  const appointments = (stats.vetAppointments ?? 0) + (stats.labAppointments ?? 0);
  const card = (label: string, value: number | undefined, link?: string): DashboardCard => ({
    label,
    value: value ?? 0,
    link,
  });

  switch (stats.role) {
    case RoleNames.Admin:
      return [
        card('Pets', stats.pets, '/pets'),
        card('Pet owners', stats.petOwners, '/pet-owners'),
        card('Veterinarians', stats.vets, '/vets'),
        card('Vet and lab appointments', appointments, '/appointments'),
      ];
    case RoleNames.PetOwner:
      return [
        card('My pets', stats.pets, '/pets'),
        card('Upcoming appointments', stats.upcomingAppointments, '/appointments'),
        card('My orders', stats.medicineOrders, '/orders'),
        { ...card('Wallet balance', stats.walletBalance, '/wallet'), money: true },
      ];
    case RoleNames.Vet:
      return [
        card("Today's visits", stats.todayAppointments, '/appointments'),
        card('Visits in the last 7 days', stats.weekAppointments, '/appointments'),
        card('My patients', stats.totalPatients, '/pets'),
        card('All my visits', stats.vetAppointments, '/appointments'),
      ];
    case RoleNames.LabTechnician:
      return [
        card('Tests awaiting a result', stats.pendingTests, '/appointments'),
        card('Tests with a result', stats.completedTests),
        card('All appointments', stats.labAppointments, '/appointments'),
      ];
    case RoleNames.StoreManager:
      return [
        card('Orders to confirm', stats.pendingOrders, '/orders'),
        card('All orders', stats.medicineOrders, '/orders'),
        card('Medicines in stock', stats.medicines, '/stores'),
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
