import type { UserRole } from '../../../generated/prisma/enums';

export type AuthUserResponse = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  isEmailVerified: boolean;
};

export type AuthResponse = {
  status: number;
  message: string;
  accessToken?: string;
  user?: AuthUserResponse;
};
