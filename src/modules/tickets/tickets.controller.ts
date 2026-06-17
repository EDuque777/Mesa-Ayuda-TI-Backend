import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAccessGuard } from '../../common/guards/jwt-access.guard';
import type { AuthenticatedUser } from '../../common/types/authenticated-request.type';
import { CreateTicketCommentDto } from './dto/create-ticket-comment.dto';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { ListTicketsQueryDto } from './dto/list-tickets-query.dto';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { TicketsService } from './services/tickets.service';
import type {
  KanbanTicketsResponse,
  ListTicketsResponse,
  TicketCommentResponse,
  TicketDetail,
  TicketHistoryResponse,
  TicketMetricsResponse,
  TicketResponse,
} from './types/tickets-response.type';

@Controller('tickets')
@UseGuards(JwtAccessGuard)
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  async createTicket(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTicketDto,
  ): Promise<TicketResponse> {
    return this.ticketsService.createTicket(user, dto);
  }

  @Get()
  async listTickets(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListTicketsQueryDto,
  ): Promise<ListTicketsResponse> {
    return this.ticketsService.listTickets(user, query);
  }

  @Get('kanban')
  async getKanbanTickets(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListTicketsQueryDto,
  ): Promise<KanbanTicketsResponse> {
    return this.ticketsService.getKanbanTickets(user, query);
  }

  @Get('metrics')
  async getMetrics(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListTicketsQueryDto,
  ): Promise<TicketMetricsResponse> {
    return this.ticketsService.getMetrics(user, query);
  }

  @Get('export.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="tickets.csv"')
  async exportTicketsCsv(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListTicketsQueryDto,
  ): Promise<string> {
    return this.ticketsService.exportTicketsCsv(user, query);
  }

  @Get('export.xlsx')
  @Header(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  @Header('Content-Disposition', 'attachment; filename="tickets.xlsx"')
  async exportTicketsXlsx(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListTicketsQueryDto,
  ): Promise<Buffer> {
    return this.ticketsService.exportTicketsXlsx(user, query);
  }

  @Get(':id')
  async getTicketDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') ticketId: string,
  ): Promise<TicketDetail> {
    return this.ticketsService.getTicketDetail(user, ticketId);
  }

  @Patch(':id')
  async updateTicket(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') ticketId: string,
    @Body() dto: UpdateTicketDto,
  ): Promise<TicketResponse> {
    return this.ticketsService.updateTicket(user, ticketId, dto);
  }

  @Patch(':id/status')
  async updateTicketStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') ticketId: string,
    @Body() dto: UpdateTicketStatusDto,
  ): Promise<TicketResponse> {
    return this.ticketsService.updateTicketStatus(user, ticketId, dto);
  }

  @Post(':id/comments')
  async addComment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') ticketId: string,
    @Body() dto: CreateTicketCommentDto,
  ): Promise<TicketCommentResponse> {
    return this.ticketsService.addComment(user, ticketId, dto);
  }

  @Get(':id/comments')
  async listComments(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') ticketId: string,
  ): Promise<TicketCommentResponse[]> {
    return this.ticketsService.listComments(user, ticketId);
  }

  @Get(':id/history')
  async listHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') ticketId: string,
  ): Promise<TicketHistoryResponse[]> {
    return this.ticketsService.listHistory(user, ticketId);
  }
}
