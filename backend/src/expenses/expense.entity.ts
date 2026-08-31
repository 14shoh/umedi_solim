import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

/** doctorId = NULL means a general clinic expense (rent, shared supplies, ...). */
@Entity('expenses')
export class Expense {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: string;

  @Column({ type: 'datetime' })
  date: Date;

  @Column()
  description: string;

  @Column({ nullable: true })
  category: string;

  @Column({ type: 'int', nullable: true })
  doctorId: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
