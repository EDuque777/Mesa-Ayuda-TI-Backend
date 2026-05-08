export type AuthUserResponse = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  isEmailVerified: boolean;
};

export type AuthResponse = {
  status: number;
  message: string;
  accessToken?: string;
  user?: AuthUserResponse;
};
