import { Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { VisitsService } from './visits.service';
import { CreateVisitDto } from './dto/create-visit.dto';
import { AddVisitServiceDto } from './dto/add-visit-service.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { Role, isStaffRole } from '../common/enums/role.enum';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';

@Controller('visits')
export class VisitsController {
  constructor(private readonly visitsService: VisitsService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  create(@Body() dto: CreateVisitDto) {
    return this.visitsService.create(dto);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.DOCTOR, Role.SPECIALIST)
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const visit = await this.visitsService.findOne(id);
    if (isStaffRole(user.role) && user.doctorId !== visit.doctorId) {
      throw new ForbiddenException('This visit belongs to another doctor');
    }
    return visit;
  }

  @Get(':id/services')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.DOCTOR, Role.SPECIALIST)
  getServices(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.visitsService.getServices(id, user);
  }

  @Post(':id/services')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  addService(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddVisitServiceDto,
  ) {
    return this.visitsService.addService(id, dto);
  }

  @Post(':id/call')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.DOCTOR, Role.SPECIALIST)
  call(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.visitsService.call(id, user);
  }

  @Post(':id/complete')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.DOCTOR, Role.SPECIALIST)
  complete(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.visitsService.complete(id, user);
  }
}
