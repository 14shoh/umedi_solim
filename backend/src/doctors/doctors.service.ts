import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Doctor } from './doctor.entity';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';

@Injectable()
export class DoctorsService {
  constructor(
    @InjectRepository(Doctor)
    private readonly doctorsRepository: Repository<Doctor>,
  ) {}

  create(dto: CreateDoctorDto): Promise<Doctor> {
    return this.doctorsRepository.save(
      this.doctorsRepository.create({
        ...dto,
        commissionPercent: (dto.commissionPercent ?? 0).toFixed(2),
      }),
    );
  }

  findAll(includeInactive = false): Promise<Doctor[]> {
    return this.doctorsRepository.find({
      where: includeInactive ? {} : { active: true },
      order: { fullName: 'ASC' },
    });
  }

  async findOne(id: number): Promise<Doctor> {
    const doctor = await this.doctorsRepository.findOne({ where: { id } });
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }
    return doctor;
  }

  async update(id: number, dto: UpdateDoctorDto): Promise<Doctor> {
    const doctor = await this.findOne(id);
    Object.assign(doctor, {
      ...dto,
      commissionPercent:
        dto.commissionPercent !== undefined
          ? dto.commissionPercent.toFixed(2)
          : doctor.commissionPercent,
    });
    return this.doctorsRepository.save(doctor);
  }

  async remove(id: number): Promise<void> {
    const doctor = await this.findOne(id);
    doctor.active = false;
    await this.doctorsRepository.save(doctor);
  }
}
