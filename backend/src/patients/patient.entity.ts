import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('patients')
export class Patient {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  firstName: string;

  @Column()
  lastName: string;

  @Column({ type: 'int', nullable: true })
  birthYear: number | null;

  @Column({ nullable: true })
  address: string;

  @Index()
  @Column({ type: 'varchar', nullable: true })
  phone: string | null;

  @Column({ type: 'datetime', nullable: true })
  lastVisitAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
