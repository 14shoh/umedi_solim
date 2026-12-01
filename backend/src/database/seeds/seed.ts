import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppModule } from '../../app.module';
import { UsersService } from '../../users/users.service';
import { ServicesService } from '../../medical-services/services.service';
import { DoctorsService } from '../../doctors/doctors.service';
import { Role } from '../../common/enums/role.enum';
import { CommissionMode } from '../../common/enums/commission.enum';
import { StaffType } from '../../common/enums/staff-type.enum';
import { Doctor } from '../../doctors/doctor.entity';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const configService = app.get(ConfigService);
  const usersService = app.get(UsersService);
  const servicesService = app.get(ServicesService);
  const doctorsService = app.get(DoctorsService);
  const doctorsRepository = app.get<Repository<Doctor>>(getRepositoryToken(Doctor));

  // 1. Super admin login
  const superAdminEmail = configService.get<string>('seed.superAdminEmail')!;
  const existingAdmin = await usersService.findByEmail(superAdminEmail);
  if (!existingAdmin) {
    await usersService.create({
      email: superAdminEmail,
      password: configService.get<string>('seed.superAdminPassword')!,
      role: Role.SUPER_ADMIN,
      fullName: 'Главный администратор',
    });
    console.log(`Created super admin: ${superAdminEmail}`);
  }

  // 2. Service catalog — no commission fields here; everyone (doctors and
  // specialists alike) earns a flat percent of their total revenue, set on
  // their own profile.
  const catalog = [
    // Only consultation/exam services are eligible for the returning-patient
    // discount — procedures like УЗИ, массаж, etc. never get it.
    { name: 'Консультация', category: 'Приём', price: 50, discountEligible: true },
    { name: 'Обследование', category: 'Приём', price: 60, discountEligible: true },
    { name: 'УЗИ', category: 'Диагностика', price: 60 },
    { name: 'ЭКГ', category: 'Диагностика', price: 50 },
    { name: 'Массаж', category: 'Процедуры', price: 80 },
    { name: 'Хиджама', category: 'Процедуры', price: 70 },
    { name: 'Банки', category: 'Процедуры', price: 40 },
  ];
  const existingServices = await servicesService.findAll(true);
  const allServiceIds = async (names: string[]) =>
    (await servicesService.findAll(true)).filter((s) => names.includes(s.name)).map((s) => s.id);
  const serviceByName = new Set(existingServices.map((s) => s.name));
  for (const item of catalog) {
    if (!serviceByName.has(item.name)) {
      await servicesService.create(item);
      console.log(`Created service: ${item.name}`);
    }
  }

  // 3. Doctors (consultation/exam only) and specialists (procedures) — same
  // commission model: a flat percent of their total revenue for the period.
  const existingDoctors = await doctorsService.findAll(true);

  const upsertDoctor = async ({ serviceNames, ...data }: {
    fullName: string;
    type: StaffType;
    specialties: string;
    serviceNames: string[];
    roomNumber: string;
    commissionMode: CommissionMode;
    commissionPercent: number;
  }) => {
    const existing = existingDoctors.find((d) => d.fullName === data.fullName);
    if (existing) {
      await doctorsRepository.update(existing.id, {
        ...data,
        commissionPercent: data.commissionPercent.toFixed(2),
      });
      return { ...existing, ...data };
    }
    const created = await doctorsService.create({
      ...data,
      serviceIds: await allServiceIds(serviceNames),
    });
    console.log(`Created ${data.type === StaffType.DOCTOR ? 'doctor' : 'specialist'}: ${data.fullName}`);
    return created;
  };

  const zuhro = await upsertDoctor({
    fullName: 'Зухро',
    type: StaffType.SPECIALIST,
    specialties: 'массаж, банки, хиджама',
    serviceNames: ['Массаж', 'Банки', 'Хиджама'],
    roomNumber: '3',
    commissionMode: CommissionMode.NET,
    commissionPercent: 30,
  });

  const gulnora = await upsertDoctor({
    fullName: 'Гульнора',
    type: StaffType.DOCTOR,
    specialties: 'гинеколог — консультация и осмотр',
    serviceNames: ['Консультация', 'Обследование'],
    roomNumber: '1',
    commissionMode: CommissionMode.GROSS,
    commissionPercent: 30,
  });

  const farzona = await upsertDoctor({
    fullName: 'Фарзона',
    type: StaffType.SPECIALIST,
    specialties: 'УЗИ, ЭКГ',
    serviceNames: ['УЗИ', 'ЭКГ'],
    roomNumber: '2',
    commissionMode: CommissionMode.GROSS,
    commissionPercent: 25,
  });

  // 4. Login accounts, one per staff member. Login role mirrors their
  // profile type: DOCTOR -> Role.DOCTOR ("Врач"), SPECIALIST -> Role.SPECIALIST
  // ("Исполнитель") — chosen explicitly at account creation, not inferred.
  const staffLogins = [
    { email: 'zuhro@clinic.local', fullName: 'Зухро', doctorId: zuhro.id, role: Role.SPECIALIST },
    { email: 'gulnora@clinic.local', fullName: 'Гульнора', doctorId: gulnora.id, role: Role.DOCTOR },
    { email: 'farzona@clinic.local', fullName: 'Фарзона', doctorId: farzona.id, role: Role.SPECIALIST },
  ];
  for (const login of staffLogins) {
    const existingUser = await usersService.findByEmail(login.email);
    if (!existingUser) {
      await usersService.create({
        email: login.email,
        password: 'Doctor123!',
        role: login.role,
        fullName: login.fullName,
        doctorId: login.doctorId,
      });
      console.log(`Created login: ${login.email} / Doctor123!`);
    } else if (existingUser.role !== login.role) {
      await usersService.update(existingUser.id, { role: login.role });
      console.log(`Updated role for ${login.email} -> ${login.role}`);
    }
  }

  console.log('Seed complete.');
  await app.close();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
