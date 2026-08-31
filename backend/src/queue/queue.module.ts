import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { QueueGateway } from './queue.gateway';

@Module({
  imports: [AuthModule, ConfigModule],
  providers: [QueueGateway],
  exports: [QueueGateway],
})
export class QueueModule {}
