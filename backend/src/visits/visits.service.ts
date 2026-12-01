import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Visit } from './visit.entity';
import { VisitService as VisitServiceEntity } from './visit-service.entity';
import { VisitStatus, VisitServiceStatus } from '../common/enums/visit-status.enum';
import { CreateVisitDto } from './dto/create-visit.dto';
import { AddVisitServiceDto } from './dto/add-visit-service.dto';
import { PatientsService } from '../patients/patients.service';
import { ServicesService } from '../medical-services/services.service';
import { DoctorsService } from '../doctors/doctors.service';
import { QueueGateway } from '../queue/queue.gateway';
import { TtsService } from '../tts/tts.service';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { isStaffRole } from '../common/enums/role.enum';
import { StaffType } from '../common/enums/staff-type.enum';

function assertDoctorOwnsVisit(user: AuthenticatedUser, visitDoctorId: number) {
  if (isStaffRole(user.role) && user.doctorId !== visitDoctorId) {
    throw new ForbiddenException('This visit belongs to another doctor');
  }
}

@Injectable()
export class VisitsService {
  constructor(
    @InjectRepository(Visit)
    private readonly visitsRepository: Repository<Visit>,
    @InjectRepository(VisitServiceEntity)
    private readonly visitServicesRepository: Repository<VisitServiceEntity>,
    private readonly patientsService: PatientsService,
    private readonly servicesService: ServicesService,
    private readonly doctorsService: DoctorsService,
    private readonly configService: ConfigService,
    private readonly queueGateway: QueueGateway,
    private readonly ttsService: TtsService,
  ) {}

  private async nextQueueNumber(): Promise<number> {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const count = await this.visitsRepository
      .createQueryBuilder('visit')
      .where('visit.createdAt >= :startOfDay', { startOfDay })
      .getCount();
    return count + 1;
  }

  private isReturningWithinWindow(lastVisitAt: Date | null): boolean {
    if (!lastVisitAt) {
      return false;
    }
    const days = this.configService.get<number>(
      'business.returningPatientDiscountDays',
    )!;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return lastVisitAt >= cutoff;
  }

  /**
   * When the performer is a specialist, the clinic may also credit a
   * supervising doctor with a separate cut of the same service. That doctor
   * must actually be a DOCTOR-type profile, not another specialist.
   */
  private async resolveSupervisingDoctorId(
    supervisingDoctorId: number | undefined,
  ): Promise<number | null> {
    if (!supervisingDoctorId) {
      return null;
    }
    const supervisor = await this.doctorsService.findOne(supervisingDoctorId);
    if (supervisor.type !== StaffType.DOCTOR) {
      throw new BadRequestException('supervisingDoctorId must be a doctor, not a specialist');
    }
    return supervisor.id;
  }

  async create(dto: CreateVisitDto): Promise<Visit> {
    if (!dto.patientId && !dto.patient) {
      throw new BadRequestException('Either patientId or patient is required');
    }

    const doctor = await this.doctorsService.findOne(dto.doctorId);
    const service = await this.servicesService.findOne(dto.serviceId);
    this.doctorsService.assertPerforms(doctor, service);

    const patient = dto.patientId
      ? await this.patientsService.findOne(dto.patientId)
      : (await this.patientsService.findOrCreate(dto.patient!)).patient;

    const supervisingDoctorId = await this.resolveSupervisingDoctorId(
      dto.supervisingDoctorId,
    );

    const discountApplied =
      service.discountEligible && this.isReturningWithinWindow(patient.lastVisitAt);
    const discountPercent = discountApplied
      ? this.configService.get<number>(
          'business.returningPatientDiscountPercent',
        )!
      : 0;

    const basePrice = dto.priceOverride ?? Number(service.price);
    const price = discountApplied
      ? basePrice * (1 - discountPercent / 100)
      : basePrice;

    const queueNumber = await this.nextQueueNumber();

    const visit = await this.visitsRepository.save(
      this.visitsRepository.create({
        patientId: patient.id,
        doctorId: doctor.id,
        status: VisitStatus.WAITING,
        queueNumber,
        discountApplied,
      }),
    );

    await this.visitServicesRepository.save(
      this.visitServicesRepository.create({
        visitId: visit.id,
        serviceId: service.id,
        doctorId: doctor.id,
        supervisingDoctorId,
        price: price.toFixed(2),
        status: VisitServiceStatus.PENDING,
      }),
    );

    await this.patientsService.markVisited(patient.id, visit.createdAt);

    await this.broadcastQueue(doctor.id);

    const created = await this.findOne(visit.id);
    this.ttsService.prepare(this.toAnnouncement(created));
    return created;
  }

  async addService(
    visitId: number,
    dto: AddVisitServiceDto,
  ): Promise<VisitServiceEntity> {
    const visit = await this.findOne(visitId);
    const service = await this.servicesService.findOne(dto.serviceId);
    const doctorId = dto.doctorId ?? visit.doctorId;
    const performer = await this.doctorsService.findOne(doctorId);
    this.doctorsService.assertPerforms(performer, service);
    const supervisingDoctorId = await this.resolveSupervisingDoctorId(
      dto.supervisingDoctorId,
    );

    const price = dto.priceOverride ?? Number(service.price);

    const entry = await this.visitServicesRepository.save(
      this.visitServicesRepository.create({
        visitId: visit.id,
        serviceId: service.id,
        doctorId,
        supervisingDoctorId,
        price: price.toFixed(2),
        status: VisitServiceStatus.PENDING,
      }),
    );

    await this.broadcastQueue(visit.doctorId);
    return entry;
  }

  async findOne(id: number): Promise<Visit> {
    const visit = await this.visitsRepository.findOne({
      where: { id },
      relations: ['patient', 'doctor'],
    });
    if (!visit) {
      throw new NotFoundException('Visit not found');
    }
    return visit;
  }

  async getServices(
    visitId: number,
    user: AuthenticatedUser,
  ): Promise<VisitServiceEntity[]> {
    const visit = await this.findOne(visitId);
    assertDoctorOwnsVisit(user, visit.doctorId);
    return this.visitServicesRepository.find({
      where: { visitId },
      relations: ['service', 'doctor'],
      order: { createdAt: 'ASC' },
    });
  }

  async call(visitId: number, user: AuthenticatedUser): Promise<Visit> {
    const visit = await this.findOne(visitId);
    assertDoctorOwnsVisit(user, visit.doctorId);
    if (visit.status !== VisitStatus.WAITING) {
      throw new BadRequestException('Only a waiting visit can be called');
    }
    visit.status = VisitStatus.CALLED;
    visit.calledAt = new Date();
    await this.visitsRepository.save(visit);

    this.queueGateway.broadcastPatientCalled(visit.doctorId, {
      visitId: visit.id,
      patientName: `${visit.patient.firstName} ${visit.patient.lastName}`,
      doctorId: visit.doctorId,
      doctorName: visit.doctor.fullName,
      roomNumber: visit.doctor.roomNumber,
      queueNumber: visit.queueNumber,
      calledAt: visit.calledAt,
    });
    await this.broadcastQueue(visit.doctorId);
    return visit;
  }

  async complete(visitId: number, user: AuthenticatedUser): Promise<Visit> {
    const visit = await this.findOne(visitId);
    assertDoctorOwnsVisit(user, visit.doctorId);
    if (visit.status !== VisitStatus.CALLED && visit.status !== VisitStatus.WAITING) {
      throw new BadRequestException('Visit is already completed or cancelled');
    }
    visit.status = VisitStatus.COMPLETED;
    visit.completedAt = new Date();
    await this.visitsRepository.save(visit);
    await this.broadcastQueue(visit.doctorId);
    return visit;
  }

  async getActiveQueue(doctorId?: number): Promise<Visit[]> {
    const qb = this.visitsRepository
      .createQueryBuilder('visit')
      .leftJoinAndSelect('visit.patient', 'patient')
      .leftJoinAndSelect('visit.doctor', 'doctor')
      .where('visit.status IN (:...statuses)', {
        statuses: [VisitStatus.WAITING, VisitStatus.CALLED],
      })
      .orderBy('visit.queueNumber', 'ASC');
    if (doctorId) {
      qb.andWhere('visit.doctorId = :doctorId', { doctorId });
    }
    return qb.getMany();
  }

  /**
   * Sanitized shape safe to show unauthenticated on the waiting-room screen.
   * Visits left open on earlier days are hidden here, but stay in the staff
   * queues so they can still be completed.
   */
  private toDisplayShape(visits: Visit[]) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    return visits.filter((v) => v.createdAt >= startOfDay).map((v) => ({
      visitId: v.id,
      patientName: `${v.patient.firstName} ${v.patient.lastName}`,
      doctorName: v.doctor.fullName,
      roomNumber: v.doctor.roomNumber,
      queueNumber: v.queueNumber,
      status: v.status,
      calledAt: v.calledAt,
    }));
  }

  private toAnnouncement(visit: Visit) {
    return {
      queueNumber: visit.queueNumber,
      firstName: visit.patient.firstName,
      lastName: visit.patient.lastName,
      doctorName: visit.doctor.fullName,
      roomNumber: visit.doctor.roomNumber,
    };
  }

  async getAnnouncement(visitId: number): Promise<Buffer> {
    const visit = await this.findOne(visitId);
    if (visit.status !== VisitStatus.CALLED) {
      throw new NotFoundException('This visit is not being called');
    }
    return this.ttsService.announcement(this.toAnnouncement(visit));
  }

  async getDisplaySnapshot() {
    return this.toDisplayShape(await this.getActiveQueue());
  }

  private async broadcastQueue(doctorId: number): Promise<void> {
    const [doctorQueue, fullQueue] = await Promise.all([
      this.getActiveQueue(doctorId),
      this.getActiveQueue(),
    ]);
    this.queueGateway.broadcastQueueUpdate(
      doctorId,
      { doctorQueue, fullQueue },
      this.toDisplayShape(fullQueue),
    );
  }
}
