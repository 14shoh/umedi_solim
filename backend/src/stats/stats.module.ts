import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Payment } from '../payments/payment.entity';
import { Visit } from '../visits/visit.entity';
import { Patient } from '../patients/patient.entity';
import { DoctorsModule } from '../doctors/doctors.module';
import { ExpensesModule } from '../expenses/expenses.module';
import { SalaryPaymentsModule } from '../salary-payments/salary-payments.module';
import { CommissionsModule } from '../commissions/commissions.module';
import { StatsService } from './stats.service';
import { StatsController } from './stats.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, Visit, Patient]),
    DoctorsModule,
    ExpensesModule,
    SalaryPaymentsModule,
    CommissionsModule,
  ],
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
