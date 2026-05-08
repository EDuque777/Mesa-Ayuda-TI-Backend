import type { AuthResponse } from './auth-response.type';

export type AuthSessionResponse = {
  response: AuthResponse;
  refreshToken: string;
};
