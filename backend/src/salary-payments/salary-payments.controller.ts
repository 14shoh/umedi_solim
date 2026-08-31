import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Query,
} from '@nestjs/common';
import { SalaryPaymentsService } from './salary-payments.service';
import { CreateSalaryPaymentDto } from './dto/create-salary-payment.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { Role, isStaffRole } from '../common/enums/role.enum';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';

@Controller('salary-payments')
export class SalaryPaymentsController {
  constructor(private readonly salaryPaymentsService: SalaryPaymentsService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  create(@Body() dto: CreateSalaryPaymentDto) {
    return this.salaryPaymentsService.create(dto);
  }

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.DOCTOR, Role.SPECIALIST)
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query('doctorId') doctorId?: string,
  ) {
    const requestedDoctorId = doctorId ? Number(doctorId) : undefined;
    if (isStaffRole(user.role)) {
      if (requestedDoctorId && requestedDoctorId !== user.doctorId) {
        throw new ForbiddenException('You can only view your own salary payments');
      }
      return this.salaryPaymentsService.findAll(user.doctorId!);
    }
    return this.salaryPaymentsService.findAll(requestedDoctorId);
  }
}
