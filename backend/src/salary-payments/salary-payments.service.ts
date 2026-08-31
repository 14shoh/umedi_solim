import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SalaryPayment } from './salary-payment.entity';
import { CreateSalaryPaymentDto } from './dto/create-salary-payment.dto';

@Injectable()
export class SalaryPaymentsService {
  constructor(
    @InjectRepository(SalaryPayment)
    private readonly salaryPaymentsRepository: Repository<SalaryPayment>,
  ) {}

  create(dto: CreateSalaryPaymentDto): Promise<SalaryPayment> {
    return this.salaryPaymentsRepository.save(
      this.salaryPaymentsRepository.create({
        ...dto,
        amountPaid: dto.amountPaid.toFixed(2),
      }),
    );
  }

  findAll(doctorId?: number): Promise<SalaryPayment[]> {
    return this.salaryPaymentsRepository.find({
      where: doctorId ? { doctorId } : {},
      order: { createdAt: 'DESC' },
    });
  }

  /** Total already paid out to a doctor within [from, to], for the "остаток к выплате" calc. */
  async sumPaid(doctorId: number, from: Date, to: Date): Promise<number> {
    const row = await this.salaryPaymentsRepository
      .createQueryBuilder('sp')
      .select('COALESCE(SUM(sp.amountPaid), 0)', 'total')
      .where('sp.doctorId = :doctorId', { doctorId })
      .andWhere('sp.periodStart >= :from AND sp.periodEnd <= :to', { from, to })
      .getRawOne<{ total: string }>();
    return Number(row?.total ?? 0);
  }
}
