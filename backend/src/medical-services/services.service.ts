import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Service } from './service.entity';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

@Injectable()
export class ServicesService {
  constructor(
    @InjectRepository(Service)
    private readonly servicesRepository: Repository<Service>,
  ) {}

  create(dto: CreateServiceDto): Promise<Service> {
    return this.servicesRepository.save(
      this.servicesRepository.create({
        ...dto,
        price: dto.price.toFixed(2),
        doctorSharePercent: (dto.doctorSharePercent ?? 0).toFixed(2),
      }),
    );
  }

  findAll(includeInactive = false): Promise<Service[]> {
    return this.servicesRepository.find({
      where: includeInactive ? {} : { active: true },
      order: { name: 'ASC' },
    });
  }

  async findOne(id: number): Promise<Service> {
    const service = await this.servicesRepository.findOne({ where: { id } });
    if (!service) {
      throw new NotFoundException('Service not found');
    }
    return service;
  }

  async update(id: number, dto: UpdateServiceDto): Promise<Service> {
    const service = await this.findOne(id);
    Object.assign(service, {
      ...dto,
      price: dto.price !== undefined ? dto.price.toFixed(2) : service.price,
      doctorSharePercent:
        dto.doctorSharePercent !== undefined
          ? dto.doctorSharePercent.toFixed(2)
          : service.doctorSharePercent,
    });
    return this.servicesRepository.save(service);
  }

  async remove(id: number): Promise<void> {
    const service = await this.findOne(id);
    service.active = false;
    await this.servicesRepository.save(service);
  }
}
