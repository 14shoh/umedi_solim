import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Catalog of billable services (consultation, ultrasound, massage, ...).
 * Staff commission is a flat percent of their own total revenue (see
 * Doctor.commissionPercent) — the one exception is `doctorSharePercent`
 * below, for when a specialist performs the service under a supervising
 * doctor's oversight.
 */
@Entity('services')
export class Service {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ nullable: true })
  category: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: string;

  /**
   * When a specialist performs this service with a supervising doctor
   * selected, that doctor gets this percent of the payment directly — set
   * once per service by the super admin, independent of the specialist's
   * own share and of the doctor's own overall commission percent.
   */
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  doctorSharePercent: string;

  /**
   * Whether the returning-patient 50% discount (revisit within N days) may
   * apply to this service. Off by default — only enable it for consultation
   * / exam services, not for procedures like УЗИ, массаж, etc.
   */
  @Column({ default: false })
  discountEligible: boolean;

  @Column({ default: true })
  active: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
