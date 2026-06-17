import type { UserRole } from '../../../generated/prisma/enums';

export type JwtPayload = {
  sub: string;
  email: string;
  role?: UserRole;
};
