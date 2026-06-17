jest.mock('../../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  TicketCategory,
  TicketPriority,
  TicketStatus,
  UserRole,
} from '../../../generated/prisma/enums';
import { TICKET_HISTORY_ACTION } from '../types/ticket-history-action.type';
import { TicketsService } from './tickets.service';
import type { PrismaService } from '../../prisma/prisma.service';

type PrismaMock = {
  $transaction: jest.Mock;
  ticket: {
    create: jest.Mock;
    findMany: jest.Mock;
    count: jest.Mock;
    findFirst: jest.Mock;
    update: jest.Mock;
  };
  ticketHistory: {
    create: jest.Mock;
    createMany: jest.Mock;
    findMany: jest.Mock;
  };
  ticketComment: {
    create: jest.Mock;
    findMany: jest.Mock;
  };
};

type TransactionCallback = (client: PrismaMock) => Promise<unknown>;
type TransactionInput = Promise<unknown>[] | TransactionCallback;

describe('TicketsService', () => {
  const now = new Date('2026-06-05T10:00:00.000Z');
  const later = new Date('2026-06-05T11:00:00.000Z');
  const baseTicket = {
    id: 'ticket-1',
    subject: 'VPN issue',
    description: 'Cannot connect to VPN',
    category: TicketCategory.NETWORK,
    priority: TicketPriority.HIGH,
    status: TicketStatus.NEW,
    createdById: 'user-1',
    createdAt: now,
    updatedAt: now,
  };
  const userName = {
    firstName: 'Edwin',
    lastName: 'Diaz',
  };
  const userNameSelect = {
    firstName: true,
    lastName: true,
  };
  const baseTicketWithCreator = {
    ...baseTicket,
    createdBy: userName,
  };
  const baseTicketResponse = {
    ...baseTicket,
    createdByFullName: 'Edwin Diaz',
  };
  const regularUser = {
    id: 'user-1',
    email: 'user@example.com',
    role: UserRole.USER,
  };
  const superAdmin = {
    id: 'admin-1',
    email: 'admin@example.com',
    role: UserRole.SUPER_ADMIN,
  };

  let prisma: PrismaMock;
  let service: TicketsService;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn((input: TransactionInput): Promise<unknown> => {
        if (Array.isArray(input)) {
          return Promise.all(input);
        }

        return input(prisma);
      }),
      ticket: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      ticketHistory: {
        create: jest.fn(),
        createMany: jest.fn(),
        findMany: jest.fn(),
      },
      ticketComment: {
        create: jest.fn(),
        findMany: jest.fn(),
      },
    };

    service = new TicketsService(prisma as unknown as PrismaService);
  });

  it('creates a ticket with initial NEW status history', async () => {
    prisma.ticket.create.mockResolvedValue(baseTicketWithCreator);
    prisma.ticketHistory.create.mockResolvedValue({});

    await expect(
      service.createTicket(regularUser, {
        subject: ' VPN issue ',
        description: ' Cannot connect to VPN ',
        category: TicketCategory.NETWORK,
        priority: TicketPriority.HIGH,
      }),
    ).resolves.toEqual(baseTicketResponse);

    expect(prisma.ticket.create).toHaveBeenCalledWith({
      data: {
        subject: 'VPN issue',
        description: 'Cannot connect to VPN',
        category: TicketCategory.NETWORK,
        priority: TicketPriority.HIGH,
        createdById: 'user-1',
      },
      include: {
        createdBy: {
          select: userNameSelect,
        },
      },
    });
    expect(prisma.ticketHistory.create).toHaveBeenCalledWith({
      data: {
        ticketId: 'ticket-1',
        actorId: 'user-1',
        action: TICKET_HISTORY_ACTION.CREATED,
        field: 'status',
        fromValue: null,
        toValue: TicketStatus.NEW,
      },
    });
  });

  it('lists tickets with user isolation, filters and text search', async () => {
    prisma.ticket.findMany.mockResolvedValue([baseTicketWithCreator]);
    prisma.ticket.count.mockResolvedValue(1);

    await expect(
      service.listTickets(regularUser, {
        status: TicketStatus.NEW,
        priority: TicketPriority.HIGH,
        category: TicketCategory.NETWORK,
        search: ' vpn ',
        page: 2,
        limit: 10,
      }),
    ).resolves.toEqual({
      data: [baseTicketResponse],
      meta: {
        page: 2,
        limit: 10,
        total: 1,
        totalPages: 1,
      },
    });

    const expectedWhere = {
      createdById: 'user-1',
      status: TicketStatus.NEW,
      priority: TicketPriority.HIGH,
      category: TicketCategory.NETWORK,
      OR: [
        {
          subject: {
            contains: 'vpn',
            mode: 'insensitive',
          },
        },
        {
          description: {
            contains: 'vpn',
            mode: 'insensitive',
          },
        },
      ],
    };

    expect(prisma.ticket.findMany).toHaveBeenCalledWith({
      where: expectedWhere,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      skip: 10,
      take: 10,
      include: {
        createdBy: {
          select: userNameSelect,
        },
      },
    });
    expect(prisma.ticket.count).toHaveBeenCalledWith({
      where: expectedWhere,
    });
  });

  it('lists all tickets for super admins without user isolation', async () => {
    prisma.ticket.findMany.mockResolvedValue([baseTicketWithCreator]);
    prisma.ticket.count.mockResolvedValue(1);

    await expect(
      service.listTickets(superAdmin, {
        status: TicketStatus.NEW,
        search: ' vpn ',
      }),
    ).resolves.toEqual({
      data: [baseTicketResponse],
      meta: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    });

    const expectedWhere = {
      status: TicketStatus.NEW,
      OR: [
        {
          subject: {
            contains: 'vpn',
            mode: 'insensitive',
          },
        },
        {
          description: {
            contains: 'vpn',
            mode: 'insensitive',
          },
        },
      ],
    };

    expect(prisma.ticket.findMany).toHaveBeenCalledWith({
      where: expectedWhere,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      skip: 0,
      take: 20,
      include: {
        createdBy: {
          select: userNameSelect,
        },
      },
    });
    expect(prisma.ticket.count).toHaveBeenCalledWith({
      where: expectedWhere,
    });
  });

  it('loads ticket detail only for the authenticated user', async () => {
    prisma.ticket.findFirst.mockResolvedValue({
      ...baseTicketWithCreator,
      comments: [],
      history: [],
    });

    await service.getTicketDetail(regularUser, 'ticket-1');

    expect(prisma.ticket.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'ticket-1',
        createdById: 'user-1',
      },
      include: {
        createdBy: {
          select: userNameSelect,
        },
        comments: {
          orderBy: { createdAt: 'asc' },
          include: {
            author: {
              select: userNameSelect,
            },
          },
        },
        history: {
          orderBy: { createdAt: 'asc' },
          include: {
            actor: {
              select: userNameSelect,
            },
          },
        },
      },
    });
  });

  it('loads ticket detail for any ticket when the user is a super admin', async () => {
    prisma.ticket.findFirst.mockResolvedValue({
      ...baseTicketWithCreator,
      comments: [],
      history: [],
    });

    await service.getTicketDetail(superAdmin, 'ticket-1');

    expect(prisma.ticket.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'ticket-1',
      },
      include: {
        createdBy: {
          select: userNameSelect,
        },
        comments: {
          orderBy: { createdAt: 'asc' },
          include: {
            author: {
              select: userNameSelect,
            },
          },
        },
        history: {
          orderBy: { createdAt: 'asc' },
          include: {
            actor: {
              select: userNameSelect,
            },
          },
        },
      },
    });
  });

  it('throws not found when a ticket does not belong to the user', async () => {
    prisma.ticket.findFirst.mockResolvedValue(null);

    await expect(
      service.getTicketDetail(
        {
          ...regularUser,
          id: 'user-2',
        },
        'ticket-1',
      ),
    ).rejects.toThrow(new NotFoundException('Ticket not found'));
  });

  it('rejects ticket updates from regular users', async () => {
    await expect(
      service.updateTicket(regularUser, 'ticket-1', {
        subject: 'Updated subject',
      }),
    ).rejects.toThrow(
      new ForbiddenException('Only super administrators can update tickets'),
    );

    expect(prisma.ticket.findFirst).not.toHaveBeenCalled();
    expect(prisma.ticket.update).not.toHaveBeenCalled();
  });

  it('rejects status updates from regular users', async () => {
    await expect(
      service.updateTicketStatus(regularUser, 'ticket-1', {
        status: TicketStatus.IN_PROGRESS,
      }),
    ).rejects.toThrow(
      new ForbiddenException('Only super administrators can update tickets'),
    );

    expect(prisma.ticket.findFirst).not.toHaveBeenCalled();
    expect(prisma.ticket.update).not.toHaveBeenCalled();
  });

  it('updates any ticket for super admins and records field history', async () => {
    const updatedTicket = {
      ...baseTicketWithCreator,
      subject: 'VPN outage',
      priority: TicketPriority.URGENT,
      updatedAt: later,
    };
    const updatedTicketResponse = {
      ...baseTicketResponse,
      subject: 'VPN outage',
      priority: TicketPriority.URGENT,
      updatedAt: later,
    };
    prisma.ticket.findFirst.mockResolvedValue(baseTicketWithCreator);
    prisma.ticket.update.mockResolvedValue(updatedTicket);
    prisma.ticketHistory.createMany.mockResolvedValue({ count: 2 });

    await expect(
      service.updateTicket(superAdmin, 'ticket-1', {
        subject: ' VPN outage ',
        priority: TicketPriority.URGENT,
      }),
    ).resolves.toEqual(updatedTicketResponse);

    expect(prisma.ticket.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'ticket-1',
      },
      include: {
        createdBy: {
          select: userNameSelect,
        },
      },
    });
    expect(prisma.ticket.update).toHaveBeenCalledWith({
      where: { id: 'ticket-1' },
      data: {
        subject: 'VPN outage',
        priority: TicketPriority.URGENT,
      },
      include: {
        createdBy: {
          select: userNameSelect,
        },
      },
    });
    expect(prisma.ticketHistory.createMany).toHaveBeenCalledWith({
      data: [
        {
          ticketId: 'ticket-1',
          actorId: 'admin-1',
          action: TICKET_HISTORY_ACTION.UPDATED,
          field: 'subject',
          fromValue: 'VPN issue',
          toValue: 'VPN outage',
        },
        {
          ticketId: 'ticket-1',
          actorId: 'admin-1',
          action: TICKET_HISTORY_ACTION.UPDATED,
          field: 'priority',
          fromValue: TicketPriority.HIGH,
          toValue: TicketPriority.URGENT,
        },
      ],
    });
  });

  it('changes ticket status and records history', async () => {
    const updatedTicket = {
      ...baseTicketWithCreator,
      status: TicketStatus.IN_PROGRESS,
      updatedAt: later,
    };
    const updatedTicketResponse = {
      ...baseTicketResponse,
      status: TicketStatus.IN_PROGRESS,
      updatedAt: later,
    };
    prisma.ticket.findFirst.mockResolvedValue(baseTicketWithCreator);
    prisma.ticket.update.mockResolvedValue(updatedTicket);
    prisma.ticketHistory.create.mockResolvedValue({});

    await expect(
      service.updateTicketStatus(superAdmin, 'ticket-1', {
        status: TicketStatus.IN_PROGRESS,
      }),
    ).resolves.toEqual(updatedTicketResponse);

    expect(prisma.ticket.update).toHaveBeenCalledWith({
      where: { id: 'ticket-1' },
      data: {
        status: TicketStatus.IN_PROGRESS,
      },
      include: {
        createdBy: {
          select: userNameSelect,
        },
      },
    });
    expect(prisma.ticketHistory.create).toHaveBeenCalledWith({
      data: {
        ticketId: 'ticket-1',
        actorId: 'admin-1',
        action: TICKET_HISTORY_ACTION.STATUS_CHANGED,
        field: 'status',
        fromValue: TicketStatus.NEW,
        toValue: TicketStatus.IN_PROGRESS,
      },
    });
  });

  it('adds a comment and records history', async () => {
    const comment = {
      id: 'comment-1',
      ticketId: 'ticket-1',
      authorId: 'user-1',
      content: 'Restarted router',
      createdAt: later,
    };
    const commentWithAuthor = {
      ...comment,
      author: userName,
    };
    const commentResponse = {
      ...comment,
      authorFullName: 'Edwin Diaz',
    };
    prisma.ticket.findFirst.mockResolvedValue(baseTicket);
    prisma.ticketComment.create.mockResolvedValue(commentWithAuthor);
    prisma.ticketHistory.create.mockResolvedValue({});

    await expect(
      service.addComment(regularUser, 'ticket-1', {
        content: ' Restarted router ',
      }),
    ).resolves.toEqual(commentResponse);

    expect(prisma.ticketComment.create).toHaveBeenCalledWith({
      data: {
        ticketId: 'ticket-1',
        authorId: 'user-1',
        content: 'Restarted router',
      },
      include: {
        author: {
          select: userNameSelect,
        },
      },
    });
    expect(prisma.ticketHistory.create).toHaveBeenCalledWith({
      data: {
        ticketId: 'ticket-1',
        actorId: 'user-1',
        action: TICKET_HISTORY_ACTION.COMMENT_ADDED,
        field: 'comment',
        fromValue: null,
        toValue: 'Restarted router',
      },
    });
    expect(prisma.ticket.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'ticket-1',
        createdById: 'user-1',
      },
    });
  });

  it('adds comments to any ticket when the user is a super admin', async () => {
    const comment = {
      id: 'comment-1',
      ticketId: 'ticket-1',
      authorId: 'admin-1',
      content: 'Taking ownership',
      createdAt: later,
    };
    const commentWithAuthor = {
      ...comment,
      author: {
        firstName: 'Admin',
        lastName: 'User',
      },
    };
    const commentResponse = {
      ...comment,
      authorFullName: 'Admin User',
    };
    prisma.ticket.findFirst.mockResolvedValue({
      ...baseTicket,
      createdById: 'user-2',
    });
    prisma.ticketComment.create.mockResolvedValue(commentWithAuthor);
    prisma.ticketHistory.create.mockResolvedValue({});

    await expect(
      service.addComment(superAdmin, 'ticket-1', {
        content: ' Taking ownership ',
      }),
    ).resolves.toEqual(commentResponse);

    expect(prisma.ticket.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'ticket-1',
      },
    });
    expect(prisma.ticketComment.create).toHaveBeenCalledWith({
      data: {
        ticketId: 'ticket-1',
        authorId: 'admin-1',
        content: 'Taking ownership',
      },
      include: {
        author: {
          select: userNameSelect,
        },
      },
    });
    expect(prisma.ticketHistory.create).toHaveBeenCalledWith({
      data: {
        ticketId: 'ticket-1',
        actorId: 'admin-1',
        action: TICKET_HISTORY_ACTION.COMMENT_ADDED,
        field: 'comment',
        fromValue: null,
        toValue: 'Taking ownership',
      },
    });
  });

  it('lists comments and history for any ticket when the user is a super admin', async () => {
    prisma.ticket.findFirst.mockResolvedValue(baseTicket);
    prisma.ticketComment.findMany.mockResolvedValue([]);
    prisma.ticketHistory.findMany.mockResolvedValue([]);

    await expect(service.listComments(superAdmin, 'ticket-1')).resolves.toEqual(
      [],
    );
    await expect(service.listHistory(superAdmin, 'ticket-1')).resolves.toEqual(
      [],
    );

    expect(prisma.ticket.findFirst).toHaveBeenNthCalledWith(1, {
      where: {
        id: 'ticket-1',
      },
    });
    expect(prisma.ticket.findFirst).toHaveBeenNthCalledWith(2, {
      where: {
        id: 'ticket-1',
      },
    });
  });

  it('returns metrics with zero-filled enum buckets', async () => {
    prisma.ticket.findMany.mockResolvedValue([
      baseTicket,
      {
        ...baseTicket,
        id: 'ticket-2',
        category: TicketCategory.SOFTWARE,
        priority: TicketPriority.LOW,
        status: TicketStatus.RESOLVED,
      },
    ]);

    await expect(service.getMetrics(regularUser, {})).resolves.toEqual({
      total: 2,
      byStatus: {
        [TicketStatus.NEW]: 1,
        [TicketStatus.IN_PROGRESS]: 0,
        [TicketStatus.RESOLVED]: 1,
      },
      byCategory: {
        [TicketCategory.HARDWARE]: 0,
        [TicketCategory.SOFTWARE]: 1,
        [TicketCategory.NETWORK]: 1,
        [TicketCategory.ACCESS]: 0,
        [TicketCategory.EMAIL]: 0,
        [TicketCategory.OTHER]: 0,
      },
      byPriority: {
        [TicketPriority.LOW]: 1,
        [TicketPriority.MEDIUM]: 0,
        [TicketPriority.HIGH]: 1,
        [TicketPriority.URGENT]: 0,
      },
    });

    expect(prisma.ticket.findMany).toHaveBeenCalledWith({
      where: { createdById: 'user-1' },
      select: {
        status: true,
        category: true,
        priority: true,
      },
    });
  });

  it('exports filtered tickets to escaped CSV', async () => {
    prisma.ticket.findMany.mockResolvedValue([
      {
        ...baseTicket,
        subject: 'Printer, jam',
        description: 'Needs "special"\nattention',
      },
    ]);

    await expect(service.exportTicketsCsv(regularUser, {})).resolves.toBe(
      [
        'id,subject,description,category,priority,status,createdAt,updatedAt',
        'ticket-1,"Printer, jam","Needs ""special""\nattention",NETWORK,HIGH,NEW,2026-06-05T10:00:00.000Z,2026-06-05T10:00:00.000Z',
      ].join('\r\n'),
    );
    expect(prisma.ticket.findMany).toHaveBeenCalledWith({
      where: { createdById: 'user-1' },
      orderBy: [{ createdAt: 'asc' }, { updatedAt: 'asc' }],
    });
  });

  it('exports filtered tickets to a styled XLSX workbook', async () => {
    prisma.ticket.findMany.mockResolvedValue([
      {
        ...baseTicketWithCreator,
        subject: 'Printer report',
        description: 'Needs attention',
      },
    ]);

    const workbook = await service.exportTicketsXlsx(regularUser, {});
    const workbookText = workbook.toString('utf8');

    expect(Buffer.isBuffer(workbook)).toBe(true);
    expect(workbook.subarray(0, 2).toString()).toBe('PK');
    expect(workbookText).toContain('[Content_Types].xml');
    expect(workbookText).toContain('xl/worksheets/sheet1.xml');
    expect(workbookText).toContain('Descripci\u00f3n');
    expect(workbookText).toContain('Printer report');
    expect(workbookText).toContain('Edwin Diaz');
    expect(prisma.ticket.findMany).toHaveBeenCalledWith({
      where: { createdById: 'user-1' },
      orderBy: [{ createdAt: 'asc' }, { updatedAt: 'asc' }],
      include: {
        createdBy: {
          select: userNameSelect,
        },
      },
    });
  });
});
