import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Visit } from './visit.entity';
import { VisitService } from './visit-service.entity';
import { VisitsService } from './visits.service';
import { VisitsController } from './visits.controller';
import { QueueController } from './queue.controller';
import { PatientsModule } from '../patients/patients.module';
import { MedicalServicesModule } from '../medical-services/medical-services.module';
import { DoctorsModule } from '../doctors/doctors.module';
import { QueueModule } from '../queue/queue.module';
import { TtsModule } from '../tts/tts.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Visit, VisitService]),
    PatientsModule,
    MedicalServicesModule,
    DoctorsModule,
    QueueModule,
    TtsModule,
  ],
  controllers: [VisitsController, QueueController],
  providers: [VisitsService],
  exports: [VisitsService, TypeOrmModule],
})
export class VisitsModule {}
