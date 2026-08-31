import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Expense } from './expense.entity';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';

export interface ExpensesQuery {
  from?: Date;
  to?: Date;
  doctorId?: number;
  generalOnly?: boolean;
}

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(Expense)
    private readonly expensesRepository: Repository<Expense>,
  ) {}

  create(dto: CreateExpenseDto): Promise<Expense> {
    return this.expensesRepository.save(
      this.expensesRepository.create({
        ...dto,
        amount: dto.amount.toFixed(2),
        date: dto.date ? new Date(dto.date) : new Date(),
        doctorId: dto.doctorId ?? null,
      }),
    );
  }

  async findAll(query: ExpensesQuery): Promise<Expense[]> {
    const qb = this.expensesRepository
      .createQueryBuilder('expense')
      .orderBy('expense.date', 'DESC');
    if (query.from && query.to) {
      qb.andWhere('expense.date BETWEEN :from AND :to', {
        from: query.from,
        to: query.to,
      });
    }
    if (query.generalOnly) {
      qb.andWhere('expense.doctorId IS NULL');
    } else if (query.doctorId) {
      qb.andWhere('expense.doctorId = :doctorId', { doctorId: query.doctorId });
    }
    return qb.getMany();
  }

  /** Sum of a doctor's personal expenses within [from, to], used by CommissionsService callers. */
  async sumPersonalExpenses(doctorId: number, from: Date, to: Date): Promise<number> {
    const row = await this.expensesRepository
      .createQueryBuilder('expense')
      .select('COALESCE(SUM(expense.amount), 0)', 'total')
      .where('expense.doctorId = :doctorId', { doctorId })
      .andWhere('expense.date BETWEEN :from AND :to', { from, to })
      .getRawOne<{ total: string }>();
    return Number(row?.total ?? 0);
  }

  /** Sum of general clinic expenses (doctorId IS NULL) within [from, to]. */
  async sumGeneralExpenses(from: Date, to: Date): Promise<number> {
    const row = await this.expensesRepository
      .createQueryBuilder('expense')
      .select('COALESCE(SUM(expense.amount), 0)', 'total')
      .where('expense.doctorId IS NULL')
      .andWhere('expense.date BETWEEN :from AND :to', { from, to })
      .getRawOne<{ total: string }>();
    return Number(row?.total ?? 0);
  }

  async findOne(id: number): Promise<Expense> {
    const expense = await this.expensesRepository.findOne({ where: { id } });
    if (!expense) {
      throw new NotFoundException('Expense not found');
    }
    return expense;
  }

  async update(id: number, dto: UpdateExpenseDto): Promise<Expense> {
    const expense = await this.findOne(id);
    Object.assign(expense, {
      ...dto,
      amount: dto.amount !== undefined ? dto.amount.toFixed(2) : expense.amount,
      date: dto.date ? new Date(dto.date) : expense.date,
    });
    return this.expensesRepository.save(expense);
  }

  async remove(id: number): Promise<void> {
    const expense = await this.findOne(id);
    await this.expensesRepository.remove(expense);
  }
}
