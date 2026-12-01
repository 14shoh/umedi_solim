import { Controller, Get, Header, Param, ParseIntPipe, StreamableFile, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { VisitsService } from './visits.service';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { DoctorOwnQueueGuard } from '../common/guards/doctor-own-queue.guard';
import { Public } from '../common/decorators/public.decorator';

@Controller('queue')
export class QueueController {
  constructor(private readonly visitsService: VisitsService) {}

  /** Sanitized snapshot for the unauthenticated waiting-room TV/kiosk screen. */
  @Public()
  @Get('display')
  getDisplaySnapshot() {
    return this.visitsService.getDisplaySnapshot();
  }

  /**
   * Spoken Tajik invitation for the waiting-room screen. Only exists while the
   * visit is being called, so it exposes nothing beyond the display snapshot.
   */
  @Public()
  @SkipThrottle()
  @Get('announcement/:visitId')
  @Header('Cache-Control', 'no-store')
  async getAnnouncement(@Param('visitId', ParseIntPipe) visitId: number) {
    return new StreamableFile(await this.visitsService.getAnnouncement(visitId), {
      type: 'audio/wav',
    });
  }

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  getFullQueue() {
    return this.visitsService.getActiveQueue();
  }

  @Get('doctor/:doctorId')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.DOCTOR, Role.SPECIALIST)
  @UseGuards(DoctorOwnQueueGuard)
  getDoctorQueue(@Param('doctorId', ParseIntPipe) doctorId: number) {
    return this.visitsService.getActiveQueue(doctorId);
  }
}
