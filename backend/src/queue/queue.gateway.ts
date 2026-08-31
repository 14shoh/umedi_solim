import { Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Role, isStaffRole } from '../common/enums/role.enum';
import { JwtPayload } from '../auth/jwt-payload.interface';

const RECEPTION_ROOM = 'room:reception';
const DISPLAY_ROOM = 'room:display';
const doctorRoom = (doctorId: number) => `room:doctor:${doctorId}`;

@WebSocketGateway({
  namespace: '/queue',
  cors: { origin: true, credentials: true },
})
export class QueueGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(QueueGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  handleConnection(client: Socket) {
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ??
        (client.handshake.query?.token as string | undefined);

      if (token) {
        const payload = this.jwtService.verify<JwtPayload>(token, {
          secret: this.configService.get<string>('jwt.secret'),
        });
        if (payload.role === Role.SUPER_ADMIN || payload.role === Role.ADMIN) {
          client.join(RECEPTION_ROOM);
          client.join(DISPLAY_ROOM);
        } else if (isStaffRole(payload.role) && payload.doctorId) {
          client.join(doctorRoom(payload.doctorId));
        }
        return;
      }

      if (client.handshake.query?.display === 'true') {
        client.join(DISPLAY_ROOM);
        return;
      }

      throw new UnauthorizedException();
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Client disconnected: ${client.id}`);
  }

  emitToReception(event: string, payload: unknown) {
    this.server.to(RECEPTION_ROOM).emit(event, payload);
  }

  emitToDisplay(event: string, payload: unknown) {
    this.server.to(DISPLAY_ROOM).emit(event, payload);
  }

  emitToDoctor(doctorId: number, event: string, payload: unknown) {
    this.server.to(doctorRoom(doctorId)).emit(event, payload);
  }

  broadcastQueueUpdate(doctorId: number, payload: unknown, displayPayload: unknown) {
    this.emitToDoctor(doctorId, 'queue:updated', payload);
    this.emitToReception('queue:updated', payload);
    this.emitToDisplay('queue:updated', displayPayload);
  }

  broadcastPatientCalled(doctorId: number, payload: unknown) {
    this.emitToDoctor(doctorId, 'patient:called', payload);
    this.emitToReception('patient:called', payload);
    this.emitToDisplay('patient:called', payload);
  }
}
