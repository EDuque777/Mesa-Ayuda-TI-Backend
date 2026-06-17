import type { FastifyRequest } from 'fastify';
import type { UserRole } from '../../generated/prisma/enums';

export type AuthenticatedUser = {
  id: string;
  email: string;
  role: UserRole;
};

export type AuthenticatedRequest = FastifyRequest & {
  cookies: {
    refreshToken?: string;
  };
  user?: AuthenticatedUser;
};
