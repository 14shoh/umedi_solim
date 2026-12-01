import {
  Column,
  CreateDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CommissionMode } from '../common/enums/commission.enum';
import { StaffType } from '../common/enums/staff-type.enum';
import { Service } from '../medical-services/service.entity';

@Entity('doctors')
export class Doctor {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  fullName: string;

  /** Доктор (консультация/обследование) vs специалист (УЗИ, массаж и т.п.). */
  @Column({ type: 'enum', enum: StaffType, default: StaffType.DOCTOR })
  type: StaffType;

  /** Free-text label shown in the reception UI, e.g. "гинеколог". */
  @Column({ type: 'text', nullable: true })
  specialties: string;

  /** Catalog services this person performs — the only ones a visit can be booked for. */
  @ManyToMany(() => Service)
  @JoinTable({ name: 'doctor_services' })
  services: Service[];

  @Column({ nullable: true })
  roomNumber: string;

  @Column({ type: 'enum', enum: CommissionMode, default: CommissionMode.GROSS })
  commissionMode: CommissionMode;

  /**
   * A single percent of this person's ENTIRE revenue for the period (e.g.
   * 30% of 6000 сомони total for the month) — the same formula for doctors
   * and specialists alike, set by the super admin.
   */
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  commissionPercent: string;

  @Column({ default: true })
  active: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
