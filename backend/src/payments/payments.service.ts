import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment } from './payment.entity';
import { VisitService } from '../visits/visit-service.entity';
import { VisitServiceStatus } from '../common/enums/visit-status.enum';
import { CreatePaymentDto } from './dto/create-payment.dto';

export interface PaymentsQuery {
  from?: Date;
  to?: Date;
  doctorId?: number;
}

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentsRepository: Repository<Payment>,
    @InjectRepository(VisitService)
    private readonly visitServicesRepository: Repository<VisitService>,
  ) {}

  async create(dto: CreatePaymentDto): Promise<Payment> {
    const visitService = await this.visitServicesRepository.findOne({
      where: { id: dto.visitServiceId },
    });
    if (!visitService) {
      throw new NotFoundException('Visit service not found');
    }
    if (visitService.status === VisitServiceStatus.COMPLETED) {
      throw new BadRequestException('This service has already been paid');
    }

    const amount = dto.amount ?? Number(visitService.price);
    const payment = await this.paymentsRepository.save(
      this.paymentsRepository.create({
        visitId: visitService.visitId,
        visitServiceId: visitService.id,
        amount: amount.toFixed(2),
        date: new Date(),
        description: dto.description,
      }),
    );

    visitService.status = VisitServiceStatus.COMPLETED;
    await this.visitServicesRepository.save(visitService);

    return payment;
  }

  async findAll(query: PaymentsQuery): Promise<Payment[]> {
    const qb = this.paymentsRepository
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.visitService', 'visitService')
      .leftJoinAndSelect('visitService.service', 'service')
      .leftJoinAndSelect('visitService.doctor', 'doctor')
      .orderBy('payment.date', 'DESC');

    if (query.from && query.to) {
      qb.andWhere('payment.date BETWEEN :from AND :to', {
        from: query.from,
        to: query.to,
      });
    }
    if (query.doctorId) {
      qb.andWhere('visitService.doctorId = :doctorId', {
        doctorId: query.doctorId,
      });
    }
    return qb.getMany();
  }
}
