import type {
  Ticket,
  TicketCategory,
  TicketComment,
  TicketHistory,
  TicketPriority,
  TicketStatus,
} from '../../../generated/prisma/client';

export type TicketResponse = Ticket & {
  createdByFullName: string;
};

export type TicketCommentResponse = TicketComment & {
  authorFullName: string;
};

export type TicketHistoryResponse = TicketHistory & {
  actorFullName: string;
};

export type TicketDetail = TicketResponse & {
  comments: TicketCommentResponse[];
  history: TicketHistoryResponse[];
};

export type ListTicketsResponse = {
  data: TicketResponse[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type KanbanTicketsResponse = Record<TicketStatus, TicketResponse[]>;

export type TicketMetricsResponse = {
  total: number;
  byStatus: Record<TicketStatus, number>;
  byCategory: Record<TicketCategory, number>;
  byPriority: Record<TicketPriority, number>;
};
