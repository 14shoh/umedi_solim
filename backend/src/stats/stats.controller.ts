import { Controller, ForbiddenException, Get, Query } from '@nestjs/common';
import { StatsService } from './stats.service';
import { StatsPeriod } from './period.util';
import { Roles } from '../common/decorators/roles.decorator';
import { Role, isStaffRole } from '../common/enums/role.enum';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';

@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('summary')
  @Roles(Role.SUPER_ADMIN)
  getSummary(
    @Query('by') by: StatsPeriod = 'day',
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.statsService.getSummary(by, from, to);
  }

  /** Reception-facing: patient/visit counts for a period, no financial figures. */
  @Get('patients')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  getPatientStats(
    @Query('by') by: StatsPeriod = 'day',
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.statsService.getPatientStats(by, from, to);
  }

  @Get('doctors')
  @Roles(Role.SUPER_ADMIN, Role.DOCTOR, Role.SPECIALIST)
  getDoctorsReport(
    @CurrentUser() user: AuthenticatedUser,
    @Query('by') by: StatsPeriod = 'month',
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('doctorId') doctorId?: string,
  ) {
    let requestedDoctorId = doctorId ? Number(doctorId) : undefined;
    if (isStaffRole(user.role)) {
      if (requestedDoctorId && requestedDoctorId !== user.doctorId) {
        throw new ForbiddenException('You can only view your own statistics');
      }
      requestedDoctorId = user.doctorId!;
    }
    return this.statsService.getDoctorsReport(by, from, to, requestedDoctorId);
  }
}
