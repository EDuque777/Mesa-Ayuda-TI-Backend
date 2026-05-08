import type { FastifyRequest } from 'fastify';

export type AuthenticatedRequest = FastifyRequest & {
  cookies: {
    refreshToken?: string;
  };
};
