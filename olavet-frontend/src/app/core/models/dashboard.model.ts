// =============================================
// Dashboard models — mirror OlaVet.Application.DTOs.Dashboard.
// "Today", "this week" (last 7 days) and "this month" (last 30 days) are the clinic's local days.
// =============================================

export interface DashboardStats {
  role: string;
  // Admin fields
  petOwners?: number;
  vets?: number;
  pets?: number;
  labs?: number;
  stores?: number;
  vetAppointments?: number;
  labAppointments?: number;
  medicineOrders?: number;
  medicines?: number;
  // PetOwner fields
  upcomingAppointments?: number;
  walletBalance?: number;
  // Vet fields
  todayAppointments?: number;
  weekAppointments?: number;
  totalPatients?: number;
  // LabTechnician fields
  pendingTests?: number;
  completedTests?: number;
  // StoreManager fields
  pendingOrders?: number;
}

export interface AppointmentCounts {
  today: number;
  thisWeek: number;
  thisMonth: number;
  completed: number;
  /** Pending or confirmed. */
  scheduled: number;
  cancelled: number;
  rejected: number;
  noShow: number;
}

export interface AppointmentStats {
  vetAppointments: AppointmentCounts;
  labAppointments: AppointmentCounts;
}

export interface TopPerformers {
  topVets: { vetId: number; vetName: string; specialization: string }[];
  topLabs: { labId: number; labName: string; specialization: string }[];
  topStores: { storeId: number; storeName: string; storeAddress: string }[];
}

export interface SpeciesDistribution {
  species: string;
  count: number;
}

/** Revenue of one local day (yyyy-MM-dd); the trend has every day of the range, oldest first. */
export interface RevenueDay {
  date: string;
  vetRevenue: number;
  labRevenue: number;
  storeRevenue: number;
  totalRevenue: number;
}

export interface PaymentStats {
  /** Local dates, yyyy-MM-dd, both inclusive. */
  period: { startDate: string; endDate: string };
  totalRevenue: number;
  vetRevenue: number;
  labRevenue: number;
  storeRevenue: number;
  totalTransactions: number;
  averageTransactionAmount: number;
}
