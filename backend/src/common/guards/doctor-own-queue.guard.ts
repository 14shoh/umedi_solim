import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Role, isStaffRole } from '../enums/role.enum';
import { AuthenticatedUser } from '../decorators/current-user.decorator';

/**
 * Doctors/specialists may only reach queue/stats endpoints scoped to their
 * own doctorId. Admins bypass this restriction.
 */
@Injectable()
export class DoctorOwnQueueGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user: AuthenticatedUser = request.user;

    if (user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN) {
      return true;
    }

    const paramDoctorId = Number(request.params?.doctorId);
    if (isStaffRole(user.role) && user.doctorId === paramDoctorId) {
      return true;
    }

    throw new ForbiddenException('You can only access your own queue/data');
  }
}
