import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { VisitServiceStatus } from '../common/enums/visit-status.enum';
import { Visit } from './visit.entity';
import { Service } from '../medical-services/service.entity';
import { Doctor } from '../doctors/doctor.entity';

/**
 * One billable line item within a visit. A single visit can hold several
 * (e.g. massage + hijama with the same doctor in one sitting).
 */
@Entity('visit_services')
export class VisitService {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  visitId: number;

  @ManyToOne(() => Visit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'visitId' })
  visit: Visit;

  @Column()
  serviceId: number;

  @ManyToOne(() => Service, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'serviceId' })
  service: Service;

  /** Who actually performs the service (a doctor, or a specialist doing УЗИ/массаж/etc.). */
  @Column()
  doctorId: number;

  @ManyToOne(() => Doctor, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'doctorId' })
  doctor: Doctor;

  /**
   * When the performer is a specialist, the clinic can also credit a
   * supervising/referring doctor with their own cut of this same line item
   * (e.g. the gynecologist gets a fixed share of an ultrasound performed by
   * a dedicated ultrasound specialist).
   */
  @Column({ type: 'int', nullable: true })
  supervisingDoctorId: number | null;

  @ManyToOne(() => Doctor, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'supervisingDoctorId' })
  supervisingDoctor: Doctor | null;

  /** Actual charged price — may differ from the catalog price (discounts). */
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: string;

  @Column({
    type: 'enum',
    enum: VisitServiceStatus,
    default: VisitServiceStatus.PENDING,
  })
  status: VisitServiceStatus;

  @CreateDateColumn()
  createdAt: Date;
}
