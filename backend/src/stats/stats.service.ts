import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment } from '../payments/payment.entity';
import { Visit } from '../visits/visit.entity';
import { Patient } from '../patients/patient.entity';
import { DoctorsService } from '../doctors/doctors.service';
import { ExpensesService } from '../expenses/expenses.service';
import { SalaryPaymentsService } from '../salary-payments/salary-payments.service';
import { CommissionsService } from '../commissions/commissions.service';
import { resolveRange, StatsPeriod } from './period.util';

interface DoctorReportRow {
  doctorId: number;
  doctorName: string;
  revenue: number;
  personalExpenses: number;
  netBase: number;
  commissionEarned: number;
  amountPaid: number;
  remainingToPay: number;
}

@Injectable()
export class StatsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentsRepository: Repository<Payment>,
    @InjectRepository(Visit)
    private readonly visitsRepository: Repository<Visit>,
    @InjectRepository(Patient)
    private readonly patientsRepository: Repository<Patient>,
    private readonly doctorsService: DoctorsService,
    private readonly expensesService: ExpensesService,
    private readonly salaryPaymentsService: SalaryPaymentsService,
    private readonly commissionsService: CommissionsService,
  ) {}

  async getSummary(by: StatsPeriod, from?: string, to?: string) {
    const range = resolveRange(by, from, to);

    const payments = await this.paymentsRepository
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.visitService', 'visitService')
      .where('payment.date BETWEEN :from AND :to', range)
      .getMany();

    const totalRevenue = round2(
      payments.reduce((sum, p) => sum + Number(p.amount), 0),
    );

    const [visitsServed, generalExpenses, doctorReport] = await Promise.all([
      this.visitsRepository
        .createQueryBuilder('visit')
        .where('visit.completedAt BETWEEN :from AND :to', range)
        .getCount(),
      this.expensesService.sumGeneralExpenses(range.from, range.to),
      this.getDoctorsReport(by, from, to),
    ]);

    const totalCommissions = round2(
      doctorReport.reduce((sum, d) => sum + d.commissionEarned, 0),
    );
    const netProfit = round2(totalRevenue - generalExpenses - totalCommissions);

    return {
      period: { by, from: range.from, to: range.to },
      visitsServed,
      totalRevenue,
      generalExpenses,
      totalCommissions,
      netProfit,
    };
  }

  /**
   * Reception-facing view: how many patients came in over a period, with no
   * revenue/commission figures — those are restricted to SUPER_ADMIN.
   */
  async getPatientStats(by: StatsPeriod, from?: string, to?: string) {
    const range = resolveRange(by, from, to);

    const [visitsCount, newPatientsCount, recentVisits] = await Promise.all([
      this.visitsRepository
        .createQueryBuilder('visit')
        .where('visit.createdAt BETWEEN :from AND :to', range)
        .getCount(),
      this.patientsRepository
        .createQueryBuilder('patient')
        .where('patient.createdAt BETWEEN :from AND :to', range)
        .getCount(),
      this.visitsRepository
        .createQueryBuilder('visit')
        .leftJoinAndSelect('visit.patient', 'patient')
        .leftJoinAndSelect('visit.doctor', 'doctor')
        .where('visit.createdAt BETWEEN :from AND :to', range)
        .orderBy('visit.createdAt', 'DESC')
        .take(200)
        .getMany(),
    ]);

    const visitIds = recentVisits.map((v) => v.id);
    const paidByVisit = new Map<number, number>();
    if (visitIds.length > 0) {
      const paidRows = await this.paymentsRepository
        .createQueryBuilder('payment')
        .select('payment.visitId', 'visitId')
        .addSelect('SUM(payment.amount)', 'total')
        .where('payment.visitId IN (:...visitIds)', { visitIds })
        .groupBy('payment.visitId')
        .getRawMany<{ visitId: number; total: string }>();
      paidRows.forEach((row) => paidByVisit.set(row.visitId, Number(row.total)));
    }

    return {
      period: { by, from: range.from, to: range.to },
      visitsCount,
      newPatientsCount,
      visits: recentVisits.map((v) => ({
        visitId: v.id,
        patientName: `${v.patient.firstName} ${v.patient.lastName}`,
        phone: v.patient.phone,
        doctorId: v.doctorId,
        doctorName: v.doctor.fullName,
        status: v.status,
        discountApplied: v.discountApplied,
        amountPaid: round2(paidByVisit.get(v.id) ?? 0),
        createdAt: v.createdAt,
      })),
    };
  }

  async getDoctorsReport(
    by: StatsPeriod,
    from?: string,
    to?: string,
    doctorId?: number,
  ): Promise<DoctorReportRow[]> {
    const range = resolveRange(by, from, to);
    const doctors = doctorId
      ? [await this.doctorsService.findOne(doctorId)]
      : await this.doctorsService.findAll(true);

    const rows: DoctorReportRow[] = [];

    for (const doctor of doctors) {
      // Services this person personally performed — their flat commission
      // percent applies to this revenue.
      const ownPayments = await this.paymentsRepository
        .createQueryBuilder('payment')
        .leftJoinAndSelect('payment.visitService', 'visitService')
        .where('visitService.doctorId = :doctorId', { doctorId: doctor.id })
        .andWhere('payment.date BETWEEN :from AND :to', range)
        .getMany();

      // Services a specialist performed with this doctor selected as
      // supervisor — the doctor gets the service's own doctorSharePercent,
      // independent of the specialist's share and of this doctor's own
      // overall percent/expenses.
      const supervisingPayments = await this.paymentsRepository
        .createQueryBuilder('payment')
        .leftJoinAndSelect('payment.visitService', 'visitService')
        .leftJoinAndSelect('visitService.service', 'service')
        .where('visitService.supervisingDoctorId = :doctorId', { doctorId: doctor.id })
        .andWhere('payment.date BETWEEN :from AND :to', range)
        .getMany();

      const personalExpenses = await this.expensesService.sumPersonalExpenses(
        doctor.id,
        range.from,
        range.to,
      );

      const ownRevenue = round2(
        ownPayments.reduce((sum, p) => sum + Number(p.amount), 0),
      );
      const { grossRevenue, netBase, commission: ownCommission } =
        this.commissionsService.computeCommission(
          doctor.commissionMode,
          ownRevenue,
          personalExpenses,
          Number(doctor.commissionPercent),
        );

      const supervisingRevenue = round2(
        supervisingPayments.reduce((sum, p) => sum + Number(p.amount), 0),
      );
      const supervisingCommission = round2(
        supervisingPayments.reduce(
          (sum, p) =>
            sum + (Number(p.amount) * Number(p.visitService.service.doctorSharePercent)) / 100,
          0,
        ),
      );

      const amountPaid = await this.salaryPaymentsService.sumPaid(
        doctor.id,
        range.from,
        range.to,
      );

      const commission = round2(ownCommission + supervisingCommission);

      rows.push({
        doctorId: doctor.id,
        doctorName: doctor.fullName,
        revenue: round2(grossRevenue + supervisingRevenue),
        personalExpenses,
        netBase: round2(netBase + supervisingRevenue),
        commissionEarned: commission,
        amountPaid,
        remainingToPay: round2(commission - amountPaid),
      });
    }

    return rows;
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
