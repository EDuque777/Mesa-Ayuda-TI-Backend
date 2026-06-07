import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { JwtAccessGuard } from '../../common/guards/jwt-access.guard';
import { TicketsService } from './services/tickets.service';
import { TicketsController } from './tickets.controller';

@Module({
  imports: [JwtModule.register({})],
  controllers: [TicketsController],
  providers: [TicketsService, JwtAccessGuard],
})
export class TicketsModule {}
