import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Doctor } from './doctor.entity';
import { Service } from '../medical-services/service.entity';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';

@Injectable()
export class DoctorsService {
  constructor(
    @InjectRepository(Doctor)
    private readonly doctorsRepository: Repository<Doctor>,
  ) {}

  private async loadServices(ids: number[]): Promise<Service[]> {
    const uniqueIds = [...new Set(ids)];
    const services = await this.doctorsRepository.manager.findBy(Service, { id: In(uniqueIds) });
    if (services.length !== uniqueIds.length) {
      throw new BadRequestException('Одна из выбранных услуг не найдена');
    }
    return services;
  }

  async create({ serviceIds, ...dto }: CreateDoctorDto): Promise<Doctor> {
    return this.doctorsRepository.save(
      this.doctorsRepository.create({
        ...dto,
        services: await this.loadServices(serviceIds ?? []),
        commissionPercent: (dto.commissionPercent ?? 0).toFixed(2),
      }),
    );
  }

  findAll(includeInactive = false): Promise<Doctor[]> {
    return this.doctorsRepository.find({
      where: includeInactive ? {} : { active: true },
      relations: ['services'],
      order: { fullName: 'ASC' },
    });
  }

  async findOne(id: number): Promise<Doctor> {
    const doctor = await this.doctorsRepository.findOne({
      where: { id },
      relations: ['services'],
    });
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }
    return doctor;
  }

  async update(id: number, { serviceIds, ...dto }: UpdateDoctorDto): Promise<Doctor> {
    const doctor = await this.findOne(id);
    Object.assign(doctor, {
      ...dto,
      services: serviceIds ? await this.loadServices(serviceIds) : doctor.services,
      commissionPercent:
        dto.commissionPercent !== undefined
          ? dto.commissionPercent.toFixed(2)
          : doctor.commissionPercent,
    });
    return this.doctorsRepository.save(doctor);
  }

  /** Throws unless this person performs the given catalog service. */
  assertPerforms(doctor: Doctor, service: Service): void {
    if (!doctor.services.some((s) => s.id === service.id)) {
      throw new BadRequestException(`${doctor.fullName} не оказывает услугу «${service.name}»`);
    }
  }

  async remove(id: number): Promise<void> {
    const doctor = await this.findOne(id);
    doctor.active = false;
    await this.doctorsRepository.save(doctor);
  }
}
