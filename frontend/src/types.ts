export enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  /** Consultation/exam staff — own queue, own salary. */
  DOCTOR = 'DOCTOR',
  /** Procedure staff (УЗИ, массаж, etc.) — same queue/salary access as DOCTOR. */
  SPECIALIST = 'SPECIALIST',
}

export function isStaffRole(role: Role): boolean {
  return role === Role.DOCTOR || role === Role.SPECIALIST;
}

export enum VisitStatus {
  WAITING = 'WAITING',
  CALLED = 'CALLED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum VisitServiceStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
}

export enum CommissionMode {
  GROSS = 'GROSS',
  NET = 'NET',
}

export enum StaffType {
  DOCTOR = 'DOCTOR',
  SPECIALIST = 'SPECIALIST',
}

export interface AuthUser {
  id: number;
  email: string;
  role: Role;
  fullName: string | null;
  doctorId: number | null;
}

export interface Patient {
  id: number;
  firstName: string;
  lastName: string;
  birthYear: number | null;
  address: string | null;
  phone: string | null;
  lastVisitAt: string | null;
}

export interface Doctor {
  id: number;
  fullName: string;
  type: StaffType;
  specialties: string | null;
  /** Catalog services this person performs. */
  services: Service[];
  roomNumber: string | null;
  commissionMode: CommissionMode;
  /** Percent of their total revenue for the period — same formula for doctors and specialists. */
  commissionPercent: string;
  active: boolean;
}

export interface Service {
  id: number;
  name: string;
  category: string | null;
  price: string;
  /** Percent of the payment a supervising doctor gets when a specialist performs this service. */
  doctorSharePercent: string;
  /** Whether the returning-patient discount may apply to this service. */
  discountEligible: boolean;
  active: boolean;
}

export interface Visit {
  id: number;
  patientId: number;
  patient: Patient;
  doctorId: number;
  doctor: Doctor;
  status: VisitStatus;
  queueNumber: number;
  discountApplied: boolean;
  createdAt: string;
  calledAt: string | null;
  completedAt: string | null;
}

export interface VisitServiceItem {
  id: number;
  visitId: number;
  serviceId: number;
  service?: Service;
  doctorId: number;
  doctor?: Doctor;
  /** Doctor also credited with a cut when the performer is a specialist. */
  supervisingDoctorId: number | null;
  supervisingDoctor?: Doctor;
  price: string;
  status: VisitServiceStatus;
  createdAt: string;
}

export interface Payment {
  id: number;
  visitId: number;
  visitServiceId: number;
  visitService?: VisitServiceItem;
  amount: string;
  date: string;
  description: string | null;
}

export interface Expense {
  id: number;
  amount: string;
  date: string;
  description: string;
  category: string | null;
  doctorId: number | null;
}

export interface SalaryPayment {
  id: number;
  doctorId: number;
  periodStart: string;
  periodEnd: string;
  amountPaid: string;
  note: string | null;
}

export interface StatsSummary {
  period: { by: string; from: string; to: string };
  visitsServed: number;
  totalRevenue: number;
  generalExpenses: number;
  totalCommissions: number;
  netProfit: number;
}

export interface DoctorReportRow {
  doctorId: number;
  doctorName: string;
  revenue: number;
  personalExpenses: number;
  netBase: number;
  commissionEarned: number;
  amountPaid: number;
  remainingToPay: number;
}

export interface PatientStatsVisitRow {
  visitId: number;
  patientName: string;
  phone: string | null;
  doctorId: number;
  doctorName: string;
  status: VisitStatus;
  discountApplied: boolean;
  amountPaid: number;
  createdAt: string;
}

export interface PatientStats {
  period: { by: string; from: string; to: string };
  visitsCount: number;
  newPatientsCount: number;
  visits: PatientStatsVisitRow[];
}

export interface QueueDisplayEntry {
  visitId: number;
  patientName: string;
  doctorName: string;
  roomNumber: string | null;
  queueNumber: number;
  status: VisitStatus;
  calledAt: string | null;
}
