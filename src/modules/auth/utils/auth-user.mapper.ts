import type { AuthUserResponse } from '../types/auth-response.type';
import type { AuthUserSource } from '../types/auth-user-source.type';

export function mapAuthUser(user: AuthUserSource): AuthUserResponse {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
  };
}
