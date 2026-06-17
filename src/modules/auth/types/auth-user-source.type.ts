import type { UserRole } from '../../../generated/prisma/enums';

export type AuthUserSource = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  isEmailVerified: boolean;
};
