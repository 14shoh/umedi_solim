import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { Patient } from './patient.entity';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';

function normalizePhone(phone: string | null | undefined): string {
  return (phone ?? '').replace(/[^\d+]/g, '');
}

@Injectable()
export class PatientsService {
  constructor(
    @InjectRepository(Patient)
    private readonly patientsRepository: Repository<Patient>,
  ) {}

  async findByPhone(phone: string | null | undefined): Promise<Patient | null> {
    const normalized = normalizePhone(phone);
    if (!normalized) {
      return null;
    }
    return this.patientsRepository
      .createQueryBuilder('patient')
      .where(
        "REPLACE(REPLACE(REPLACE(REPLACE(patient.phone, ' ', ''), '-', ''), '(', ''), ')', '') = :q",
        { q: normalized },
      )
      .getOne();
  }

  async search(query: string): Promise<Patient[]> {
    const normalized = normalizePhone(query);
    const byPhone =
      normalized.length >= 3
        ? await this.patientsRepository
            .createQueryBuilder('patient')
            .where("REPLACE(REPLACE(REPLACE(REPLACE(patient.phone, ' ', ''), '-', ''), '(', ''), ')', '') LIKE :q", {
              q: `%${normalized}%`,
            })
            .getMany()
        : [];
    const byName = await this.patientsRepository.find({
      where: [
        { firstName: ILike(`%${query}%`) },
        { lastName: ILike(`%${query}%`) },
      ],
      take: 20,
    });
    const merged = new Map<number, Patient>();
    [...byPhone, ...byName].forEach((p) => merged.set(p.id, p));
    return Array.from(merged.values());
  }

  /**
   * Reception never creates duplicate patients: an existing record found by
   * phone is reused so repeat visits attach to the same patient history.
   */
  async findOrCreate(
    dto: CreatePatientDto,
  ): Promise<{ patient: Patient; isNew: boolean }> {
    const existing = await this.findByPhone(dto.phone);
    if (existing) {
      return { patient: existing, isNew: false };
    }
    const patient = await this.patientsRepository.save(
      this.patientsRepository.create(dto),
    );
    return { patient, isNew: true };
  }

  async findAll(): Promise<Patient[]> {
    return this.patientsRepository.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: number): Promise<Patient> {
    const patient = await this.patientsRepository.findOne({ where: { id } });
    if (!patient) {
      throw new NotFoundException('Patient not found');
    }
    return patient;
  }

  async update(id: number, dto: UpdatePatientDto): Promise<Patient> {
    const patient = await this.findOne(id);
    Object.assign(patient, dto);
    return this.patientsRepository.save(patient);
  }

  async markVisited(id: number, when: Date = new Date()): Promise<void> {
    await this.patientsRepository.update(id, { lastVisitAt: when });
  }
}
