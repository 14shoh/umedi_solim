import { api } from './client';
import {
  AuthUser,
  Doctor,
  DoctorReportRow,
  Expense,
  Patient,
  PatientStats,
  Payment,
  QueueDisplayEntry,
  SalaryPayment,
  Service,
  StatsSummary,
  Visit,
  VisitServiceItem,
} from '../types';

export const authApi = {
  login: (email: string, password: string) =>
    api
      .post<{ accessToken: string; user: AuthUser }>('/auth/login', {
        email,
        password,
      })
      .then((r) => r.data),
  me: () => api.get<AuthUser>('/auth/me').then((r) => r.data),
};

export const usersApi = {
  list: () => api.get('/users').then((r) => r.data),
  create: (payload: {
    email: string;
    password: string;
    role: string;
    fullName?: string;
    doctorId?: number;
  }) => api.post('/users', payload).then((r) => r.data),
  remove: (id: number) => api.delete(`/users/${id}`).then((r) => r.data),
};

export const patientsApi = {
  search: (query: string) =>
    api.get<Patient[]>('/patients', { params: { search: query } }).then((r) => r.data),
  list: () => api.get<Patient[]>('/patients').then((r) => r.data),
  get: (id: number) => api.get<Patient>(`/patients/${id}`).then((r) => r.data),
  create: (payload: {
    firstName: string;
    lastName: string;
    birthYear?: number;
    address?: string;
    phone?: string;
  }) =>
    api
      .post<{ patient: Patient; isNew: boolean }>('/patients', payload)
      .then((r) => r.data),
  update: (id: number, payload: Partial<Patient>) =>
    api.patch<Patient>(`/patients/${id}`, payload).then((r) => r.data),
};

type DoctorPayload = Partial<Omit<Doctor, 'services'>> & { serviceIds?: number[] };

export const doctorsApi = {
  list: (includeInactive = false) =>
    api
      .get<Doctor[]>('/doctors', { params: { includeInactive } })
      .then((r) => r.data),
  get: (id: number) => api.get<Doctor>(`/doctors/${id}`).then((r) => r.data),
  create: (payload: DoctorPayload) =>
    api.post<Doctor>('/doctors', payload).then((r) => r.data),
  update: (id: number, payload: DoctorPayload) =>
    api.patch<Doctor>(`/doctors/${id}`, payload).then((r) => r.data),
  remove: (id: number) => api.delete(`/doctors/${id}`).then((r) => r.data),
};

export const servicesApi = {
  list: (includeInactive = false) =>
    api
      .get<Service[]>('/medical-services', { params: { includeInactive } })
      .then((r) => r.data),
  create: (payload: Partial<Service>) =>
    api.post<Service>('/medical-services', payload).then((r) => r.data),
  update: (id: number, payload: Partial<Service>) =>
    api.patch<Service>(`/medical-services/${id}`, payload).then((r) => r.data),
  remove: (id: number) => api.delete(`/medical-services/${id}`).then((r) => r.data),
};

export const visitsApi = {
  create: (payload: {
    patientId?: number;
    patient?: Partial<Patient>;
    doctorId: number;
    serviceId: number;
    supervisingDoctorId?: number;
    priceOverride?: number;
  }) => api.post<Visit>('/visits', payload).then((r) => r.data),
  get: (id: number) => api.get<Visit>(`/visits/${id}`).then((r) => r.data),
  getServices: (id: number) =>
    api.get<VisitServiceItem[]>(`/visits/${id}/services`).then((r) => r.data),
  addService: (
    id: number,
    payload: {
      serviceId: number;
      doctorId?: number;
      supervisingDoctorId?: number;
      priceOverride?: number;
    },
  ) => api.post<VisitServiceItem>(`/visits/${id}/services`, payload).then((r) => r.data),
  call: (id: number) => api.post<Visit>(`/visits/${id}/call`).then((r) => r.data),
  complete: (id: number) => api.post<Visit>(`/visits/${id}/complete`).then((r) => r.data),
};

export const queueApi = {
  full: () => api.get<Visit[]>('/queue').then((r) => r.data),
  forDoctor: (doctorId: number) =>
    api.get<Visit[]>(`/queue/doctor/${doctorId}`).then((r) => r.data),
  display: () => api.get<QueueDisplayEntry[]>('/queue/display').then((r) => r.data),
  /** Spoken Tajik invitation (WAV) for a visit that is being called. */
  announcement: (visitId: number) =>
    api
      .get<ArrayBuffer>(`/queue/announcement/${visitId}`, {
        responseType: 'arraybuffer',
        timeout: 15_000,
      })
      .then((r) => r.data),
};

export const paymentsApi = {
  create: (payload: { visitServiceId: number; amount?: number; description?: string }) =>
    api.post<Payment>('/payments', payload).then((r) => r.data),
  list: (params?: { from?: string; to?: string; doctorId?: number }) =>
    api.get<Payment[]>('/payments', { params }).then((r) => r.data),
};

export const expensesApi = {
  list: (params?: {
    from?: string;
    to?: string;
    doctorId?: number;
    generalOnly?: boolean;
  }) => api.get<Expense[]>('/expenses', { params }).then((r) => r.data),
  create: (payload: {
    amount: number;
    date?: string;
    description: string;
    category?: string;
    doctorId?: number;
  }) => api.post<Expense>('/expenses', payload).then((r) => r.data),
  remove: (id: number) => api.delete(`/expenses/${id}`).then((r) => r.data),
};

export const salaryPaymentsApi = {
  list: (doctorId?: number) =>
    api.get<SalaryPayment[]>('/salary-payments', { params: { doctorId } }).then((r) => r.data),
  create: (payload: {
    doctorId: number;
    periodStart: string;
    periodEnd: string;
    amountPaid: number;
    note?: string;
  }) => api.post<SalaryPayment>('/salary-payments', payload).then((r) => r.data),
};

export const statsApi = {
  summary: (params: { by: string; from?: string; to?: string }) =>
    api.get<StatsSummary>('/stats/summary', { params }).then((r) => r.data),
  doctors: (params: { by: string; from?: string; to?: string; doctorId?: number }) =>
    api.get<DoctorReportRow[]>('/stats/doctors', { params }).then((r) => r.data),
  patients: (params: { by: string; from?: string; to?: string }) =>
    api.get<PatientStats>('/stats/patients', { params }).then((r) => r.data),
};
