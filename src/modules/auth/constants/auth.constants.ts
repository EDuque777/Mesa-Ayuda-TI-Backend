export const REFRESH_TOKEN_COOKIE = {
  name: 'refreshToken',
  path: '/auth',
  maxAgeSeconds: 7 * 24 * 60 * 60,
} as const;

export const EMAIL_VERIFICATION_CODE_EXPIRATION_MINUTES = 3;
export const PASSWORD_RESET_CODE_EXPIRATION_MINUTES = 3;

export const AUTH_MESSAGES = {
  passwordsDoNotMatch: 'Passwords do not match',
  emailAlreadyRegistered: 'Email already registered',
  emailPendingVerification: 'Email pending verification',
  userRegistered:
    'User registered successfully. Verification code sent to email',
  verificationCodeResent: 'Verification code sent to email',
  invalidVerificationData: 'Invalid verification data',
  emailAlreadyVerified: 'Email already verified',
  verificationCodeNotFound: 'Verification code not found',
  invalidVerificationCode: 'Invalid verification code',
  verificationCodeExpired: 'Verification code expired',
  signUpVerified: 'Email verified successfully. Signed in successfully',
  invalidCredentials: 'Invalid credentials',
  emailNotVerified: 'Email not verified',
  signInCodeSent: 'Credentials validated. Verification code sent to email',
  signInVerified: 'Sign-in verified successfully',
  signedIn: 'Signed in successfully',
  refreshTokenNotFound: 'Refresh token not found',
  invalidRefreshToken: 'Invalid refresh token',
  tokenRefreshed: 'Token refreshed successfully',
  loggedOut: 'Logged out successfully',
  passwordResetCodeSent:
    'The code has been sent successfully, please check your email.',
  passwordReset: 'Password reset successfully',
} as const;
