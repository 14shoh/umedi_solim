import { Role } from '../common/enums/role.enum';

export interface JwtPayload {
  sub: number;
  email: string;
  role: Role;
  doctorId: number | null;
}
