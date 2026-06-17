import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import {
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from '../../../generated/prisma/enums';
import { CreateTicketCommentDto } from '../dto/create-ticket-comment.dto';
import { CreateTicketDto } from '../dto/create-ticket.dto';
import { ListTicketsQueryDto } from '../dto/list-tickets-query.dto';
import { UpdateTicketStatusDto } from '../dto/update-ticket-status.dto';
import { UpdateTicketDto } from '../dto/update-ticket.dto';
import { TICKET_HISTORY_ACTION } from '../types/ticket-history-action.type';
import {
  createTicketsXlsxWorkbook,
  type TicketXlsxRow,
} from '../utils/tickets-xlsx.util';
import type {
  KanbanTicketsResponse,
  ListTicketsResponse,
  TicketCommentResponse,
  TicketDetail,
  TicketHistoryResponse,
  TicketMetricsResponse,
  TicketResponse,
} from '../types/tickets-response.type';
import type {
  Prisma,
  Ticket,
  TicketComment,
  TicketHistory,
} from '../../../generated/prisma/client';
import type { AuthenticatedUser } from '../../../common/types/authenticated-request.type';

const USER_NAME_SELECT = {
  firstName: true,
  lastName: true,
} satisfies Prisma.UserSelect;

const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  [TicketCategory.HARDWARE]: 'Hardware',
  [TicketCategory.SOFTWARE]: 'Software',
  [TicketCategory.NETWORK]: 'Red',
  [TicketCategory.ACCESS]: 'Accesos',
  [TicketCategory.EMAIL]: 'Correo',
  [TicketCategory.OTHER]: 'Otro',
};

const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  [TicketPriority.LOW]: 'Baja',
  [TicketPriority.MEDIUM]: 'Media',
  [TicketPriority.HIGH]: 'Alta',
  [TicketPriority.URGENT]: 'Urgente',
};

const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  [TicketStatus.NEW]: 'Nuevo',
  [TicketStatus.IN_PROGRESS]: 'En proceso',
  [TicketStatus.RESOLVED]: 'Resuelto',
};

type TicketUpdateChange = {
  field: string;
  fromValue: string;
  toValue: string;
};

type UserNameFields = {
  firstName: string;
  lastName: string;
};

type TicketWithCreator = Ticket & {
  createdBy: UserNameFields;
};

type TicketCommentWithAuthor = TicketComment & {
  author: UserNameFields;
};

type TicketHistoryWithActor = TicketHistory & {
  actor: UserNameFields;
};

type TicketDetailRecord = TicketWithCreator & {
  comments: TicketCommentWithAuthor[];
  history: TicketHistoryWithActor[];
};

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  async createTicket(
    user: AuthenticatedUser,
    dto: CreateTicketDto,
  ): Promise<TicketResponse> {
    const subject = this.normalizeRequiredText(dto.subject, 'subject');
    const description = this.normalizeRequiredText(
      dto.description,
      'description',
    );

    return this.prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.create({
        data: {
          subject,
          description,
          category: dto.category,
          priority: dto.priority,
          createdById: user.id,
        },
        include: {
          createdBy: {
            select: USER_NAME_SELECT,
          },
        },
      });

      await tx.ticketHistory.create({
        data: {
          ticketId: ticket.id,
          actorId: user.id,
          action: TICKET_HISTORY_ACTION.CREATED,
          field: 'status',
          fromValue: null,
          toValue: TicketStatus.NEW,
        },
      });

      return this.mapTicket(ticket);
    });
  }

  async listTickets(
    user: AuthenticatedUser,
    query: ListTicketsQueryDto,
  ): Promise<ListTicketsResponse> {
    const { page, limit, skip } = this.getPagination(query);
    const where = this.buildTicketWhere(user, query);

    const [tickets, total] = await this.prisma.$transaction([
      this.prisma.ticket.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
        include: {
          createdBy: {
            select: USER_NAME_SELECT,
          },
        },
      }),
      this.prisma.ticket.count({ where }),
    ]);

    return {
      data: tickets.map((ticket) => this.mapTicket(ticket)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getKanbanTickets(
    user: AuthenticatedUser,
    query: ListTicketsQueryDto,
  ): Promise<KanbanTicketsResponse> {
    const tickets = await this.prisma.ticket.findMany({
      where: this.buildTicketWhere(user, query),
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      include: {
        createdBy: {
          select: USER_NAME_SELECT,
        },
      },
    });

    const grouped = this.createStatusRecord<TicketResponse[]>(() => []);

    for (const ticket of tickets) {
      grouped[ticket.status].push(this.mapTicket(ticket));
    }

    return grouped;
  }

  async getMetrics(
    user: AuthenticatedUser,
    query: ListTicketsQueryDto,
  ): Promise<TicketMetricsResponse> {
    const tickets = await this.prisma.ticket.findMany({
      where: this.buildTicketWhere(user, query),
      select: {
        status: true,
        category: true,
        priority: true,
      },
    });

    const byStatus = this.createStatusRecord<number>(() => 0);
    const byCategory = this.createCategoryRecord<number>(() => 0);
    const byPriority = this.createPriorityRecord<number>(() => 0);

    for (const ticket of tickets) {
      byStatus[ticket.status] += 1;
      byCategory[ticket.category] += 1;
      byPriority[ticket.priority] += 1;
    }

    return {
      total: tickets.length,
      byStatus,
      byCategory,
      byPriority,
    };
  }

  async getTicketDetail(
    user: AuthenticatedUser,
    ticketId: string,
  ): Promise<TicketDetail> {
    const ticket = await this.prisma.ticket.findFirst({
      where: this.buildTicketAccessWhere(user, ticketId),
      include: {
        createdBy: {
          select: USER_NAME_SELECT,
        },
        comments: {
          orderBy: { createdAt: 'asc' },
          include: {
            author: {
              select: USER_NAME_SELECT,
            },
          },
        },
        history: {
          orderBy: { createdAt: 'asc' },
          include: {
            actor: {
              select: USER_NAME_SELECT,
            },
          },
        },
      },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    return this.mapTicketDetail(ticket);
  }

  async updateTicket(
    user: AuthenticatedUser,
    ticketId: string,
    dto: UpdateTicketDto,
  ): Promise<TicketResponse> {
    this.assertSuperAdmin(user);

    const ticket = await this.findTicketWithCreatorOrThrow(user, ticketId);
    const { data, changes } = this.buildTicketUpdate(ticket, dto);

    if (!this.hasUpdateFields(dto)) {
      throw new BadRequestException('At least one ticket field is required');
    }

    if (changes.length === 0) {
      return this.mapTicket(ticket);
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedTicket = await tx.ticket.update({
        where: { id: ticket.id },
        data,
        include: {
          createdBy: {
            select: USER_NAME_SELECT,
          },
        },
      });

      await tx.ticketHistory.createMany({
        data: changes.map((change) => ({
          ticketId: ticket.id,
          actorId: user.id,
          action: TICKET_HISTORY_ACTION.UPDATED,
          field: change.field,
          fromValue: change.fromValue,
          toValue: change.toValue,
        })),
      });

      return this.mapTicket(updatedTicket);
    });
  }

  async updateTicketStatus(
    user: AuthenticatedUser,
    ticketId: string,
    dto: UpdateTicketStatusDto,
  ): Promise<TicketResponse> {
    this.assertSuperAdmin(user);

    const ticket = await this.findTicketWithCreatorOrThrow(user, ticketId);

    if (ticket.status === dto.status) {
      return this.mapTicket(ticket);
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedTicket = await tx.ticket.update({
        where: { id: ticket.id },
        data: {
          status: dto.status,
        },
        include: {
          createdBy: {
            select: USER_NAME_SELECT,
          },
        },
      });

      await tx.ticketHistory.create({
        data: {
          ticketId: ticket.id,
          actorId: user.id,
          action: TICKET_HISTORY_ACTION.STATUS_CHANGED,
          field: 'status',
          fromValue: ticket.status,
          toValue: dto.status,
        },
      });

      return this.mapTicket(updatedTicket);
    });
  }

  async addComment(
    user: AuthenticatedUser,
    ticketId: string,
    dto: CreateTicketCommentDto,
  ): Promise<TicketCommentResponse> {
    const ticket = await this.findTicketOrThrow(user, ticketId);
    const content = this.normalizeRequiredText(dto.content, 'content');

    return this.prisma.$transaction(async (tx) => {
      const comment = await tx.ticketComment.create({
        data: {
          ticketId: ticket.id,
          authorId: user.id,
          content,
        },
        include: {
          author: {
            select: USER_NAME_SELECT,
          },
        },
      });

      await tx.ticketHistory.create({
        data: {
          ticketId: ticket.id,
          actorId: user.id,
          action: TICKET_HISTORY_ACTION.COMMENT_ADDED,
          field: 'comment',
          fromValue: null,
          toValue: content,
        },
      });

      return this.mapComment(comment);
    });
  }

  async listComments(
    user: AuthenticatedUser,
    ticketId: string,
  ): Promise<TicketCommentResponse[]> {
    await this.assertTicketAccess(user, ticketId);

    const comments = await this.prisma.ticketComment.findMany({
      where: { ticketId },
      orderBy: { createdAt: 'asc' },
      include: {
        author: {
          select: USER_NAME_SELECT,
        },
      },
    });

    return comments.map((comment) => this.mapComment(comment));
  }

  async listHistory(
    user: AuthenticatedUser,
    ticketId: string,
  ): Promise<TicketHistoryResponse[]> {
    await this.assertTicketAccess(user, ticketId);

    const history = await this.prisma.ticketHistory.findMany({
      where: { ticketId },
      orderBy: { createdAt: 'asc' },
      include: {
        actor: {
          select: USER_NAME_SELECT,
        },
      },
    });

    return history.map((event) => this.mapHistory(event));
  }

  async exportTicketsCsv(
    user: AuthenticatedUser,
    query: ListTicketsQueryDto,
  ): Promise<string> {
    const tickets = await this.prisma.ticket.findMany({
      where: this.buildTicketWhere(user, query),
      orderBy: [{ createdAt: 'asc' }, { updatedAt: 'asc' }],
    });

    const rows = tickets.map((ticket) => [
      ticket.id,
      ticket.subject,
      ticket.description,
      ticket.category,
      ticket.priority,
      ticket.status,
      ticket.createdAt,
      ticket.updatedAt,
    ]);

    return [
      [
        'id',
        'subject',
        'description',
        'category',
        'priority',
        'status',
        'createdAt',
        'updatedAt',
      ].join(','),
      ...rows.map((row) =>
        row.map((value) => this.escapeCsvValue(value)).join(','),
      ),
    ].join('\r\n');
  }

  async exportTicketsXlsx(
    user: AuthenticatedUser,
    query: ListTicketsQueryDto,
  ): Promise<Buffer> {
    const tickets = await this.prisma.ticket.findMany({
      where: this.buildTicketWhere(user, query),
      orderBy: [{ createdAt: 'asc' }, { updatedAt: 'asc' }],
      include: {
        createdBy: {
          select: USER_NAME_SELECT,
        },
      },
    });

    return createTicketsXlsxWorkbook(
      tickets.map((ticket) => this.mapTicketXlsxRow(ticket)),
    );
  }

  private buildTicketWhere(
    user: AuthenticatedUser,
    query: ListTicketsQueryDto,
  ): Prisma.TicketWhereInput {
    const where: Prisma.TicketWhereInput = this.isSuperAdmin(user)
      ? {}
      : {
          createdById: user.id,
        };

    if (query.status) {
      where.status = query.status;
    }

    if (query.priority) {
      where.priority = query.priority;
    }

    if (query.category) {
      where.category = query.category;
    }

    const search = query.search?.trim();

    if (search) {
      where.OR = [
        {
          subject: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          description: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ];
    }

    return where;
  }

  private getPagination(query: ListTicketsQueryDto): {
    page: number;
    limit: number;
    skip: number;
  } {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    return {
      page,
      limit,
      skip: (page - 1) * limit,
    };
  }

  private async findTicketOrThrow(
    user: AuthenticatedUser,
    ticketId: string,
  ): Promise<Ticket> {
    const ticket = await this.prisma.ticket.findFirst({
      where: this.buildTicketAccessWhere(user, ticketId),
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    return ticket;
  }

  private async findTicketWithCreatorOrThrow(
    user: AuthenticatedUser,
    ticketId: string,
  ): Promise<TicketWithCreator> {
    const ticket = await this.prisma.ticket.findFirst({
      where: this.buildTicketAccessWhere(user, ticketId),
      include: {
        createdBy: {
          select: USER_NAME_SELECT,
        },
      },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    return ticket;
  }

  private async assertTicketAccess(
    user: AuthenticatedUser,
    ticketId: string,
  ): Promise<void> {
    await this.findTicketOrThrow(user, ticketId);
  }

  private buildTicketAccessWhere(
    user: AuthenticatedUser,
    ticketId: string,
  ): Prisma.TicketWhereInput {
    return this.isSuperAdmin(user)
      ? { id: ticketId }
      : {
          id: ticketId,
          createdById: user.id,
        };
  }

  private assertSuperAdmin(user: AuthenticatedUser): void {
    if (!this.isSuperAdmin(user)) {
      throw new ForbiddenException(
        'Only super administrators can update tickets',
      );
    }
  }

  private isSuperAdmin(user: AuthenticatedUser): boolean {
    return user.role === UserRole.SUPER_ADMIN;
  }

  private buildTicketUpdate(
    ticket: Ticket,
    dto: UpdateTicketDto,
  ): {
    data: Prisma.TicketUpdateInput;
    changes: TicketUpdateChange[];
  } {
    const data: Prisma.TicketUpdateInput = {};
    const changes: TicketUpdateChange[] = [];

    if (dto.subject !== undefined) {
      const subject = this.normalizeRequiredText(dto.subject, 'subject');
      this.addChange(changes, data, 'subject', ticket.subject, subject);
    }

    if (dto.description !== undefined) {
      const description = this.normalizeRequiredText(
        dto.description,
        'description',
      );
      this.addChange(
        changes,
        data,
        'description',
        ticket.description,
        description,
      );
    }

    if (dto.category !== undefined) {
      this.addChange(changes, data, 'category', ticket.category, dto.category);
    }

    if (dto.priority !== undefined) {
      this.addChange(changes, data, 'priority', ticket.priority, dto.priority);
    }

    return { data, changes };
  }

  private addChange(
    changes: TicketUpdateChange[],
    data: Prisma.TicketUpdateInput,
    field: keyof Pick<
      Ticket,
      'subject' | 'description' | 'category' | 'priority'
    >,
    fromValue: string,
    toValue: string,
  ): void {
    if (fromValue === toValue) {
      return;
    }

    data[field] = toValue;
    changes.push({
      field,
      fromValue,
      toValue,
    });
  }

  private hasUpdateFields(dto: UpdateTicketDto): boolean {
    return (
      dto.subject !== undefined ||
      dto.description !== undefined ||
      dto.category !== undefined ||
      dto.priority !== undefined
    );
  }

  private normalizeRequiredText(value: string, field: string): string {
    const normalized = value.trim();

    if (!normalized) {
      throw new BadRequestException(`${field} cannot be empty`);
    }

    return normalized;
  }

  private mapTicket(ticket: TicketWithCreator): TicketResponse {
    const { createdBy, ...ticketData } = ticket;

    return {
      ...ticketData,
      createdByFullName: this.getFullName(createdBy),
    };
  }

  private mapTicketDetail(ticket: TicketDetailRecord): TicketDetail {
    const { comments, history, ...ticketData } = ticket;

    return {
      ...this.mapTicket(ticketData),
      comments: comments.map((comment) => this.mapComment(comment)),
      history: history.map((event) => this.mapHistory(event)),
    };
  }

  private mapComment(comment: TicketCommentWithAuthor): TicketCommentResponse {
    const { author, ...commentData } = comment;

    return {
      ...commentData,
      authorFullName: this.getFullName(author),
    };
  }

  private mapHistory(event: TicketHistoryWithActor): TicketHistoryResponse {
    const { actor, ...historyData } = event;

    return {
      ...historyData,
      actorFullName: this.getFullName(actor),
    };
  }

  private getFullName(user: UserNameFields): string {
    return [user.firstName, user.lastName]
      .map((value) => value.trim())
      .filter(Boolean)
      .join(' ');
  }

  private mapTicketXlsxRow(ticket: TicketWithCreator): TicketXlsxRow {
    return {
      id: ticket.id,
      subject: ticket.subject,
      description: ticket.description,
      category: TICKET_CATEGORY_LABELS[ticket.category],
      priority: TICKET_PRIORITY_LABELS[ticket.priority],
      status: TICKET_STATUS_LABELS[ticket.status],
      createdByFullName: this.getFullName(ticket.createdBy),
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
    };
  }

  private createStatusRecord<T>(createValue: () => T): Record<TicketStatus, T> {
    return {
      [TicketStatus.NEW]: createValue(),
      [TicketStatus.IN_PROGRESS]: createValue(),
      [TicketStatus.RESOLVED]: createValue(),
    };
  }

  private createCategoryRecord<T>(
    createValue: () => T,
  ): Record<TicketCategory, T> {
    return {
      [TicketCategory.HARDWARE]: createValue(),
      [TicketCategory.SOFTWARE]: createValue(),
      [TicketCategory.NETWORK]: createValue(),
      [TicketCategory.ACCESS]: createValue(),
      [TicketCategory.EMAIL]: createValue(),
      [TicketCategory.OTHER]: createValue(),
    };
  }

  private createPriorityRecord<T>(
    createValue: () => T,
  ): Record<TicketPriority, T> {
    return {
      [TicketPriority.LOW]: createValue(),
      [TicketPriority.MEDIUM]: createValue(),
      [TicketPriority.HIGH]: createValue(),
      [TicketPriority.URGENT]: createValue(),
    };
  }

  private escapeCsvValue(value: string | Date): string {
    const text = value instanceof Date ? value.toISOString() : value;

    if (/[",\r\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }

    return text;
  }
}
