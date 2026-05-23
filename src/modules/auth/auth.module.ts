import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MailModule } from '../mail/mail.module';
import { ForgotPasswordController } from './controllers/forgot-password.controller';
import { LogOutController } from './controllers/log-out.controller';
import { RefreshTokenController } from './controllers/refresh-token.controller';
import { ResendVerificationCodeController } from './controllers/resend-verification-code.controller';
import { ResetPasswordController } from './controllers/reset-password.controller';
import { SignInController } from './controllers/sign-in.controller';
import { SignUpController } from './controllers/sign-up.controller';
import { VerifySignInCodeController } from './controllers/verify-sign-in-code.controller';
import { VerifySignUpCodeController } from './controllers/verify-sign-up-code.controller';
import { ForgotPasswordService } from './services/forgot-password.service';
import { LogOutService } from './services/log-out.service';
import { PasswordService } from './services/password.service';
import { RefreshTokenCookieService } from './services/refresh-token-cookie.service';
import { RefreshTokenService } from './services/refresh-token.service';
import { ResendVerificationCodeService } from './services/resend-verification-code.service';
import { ResetPasswordService } from './services/reset-password.service';
import { SessionService } from './services/session.service';
import { SignInService } from './services/sign-in.service';
import { SignUpService } from './services/sign-up.service';
import { TokenService } from './services/token.service';
import { VerificationCodeService } from './services/verification-code.service';
import { VerifySignInCodeService } from './services/verify-sign-in-code.service';
import { VerifySignUpCodeService } from './services/verify-sign-up-code.service';

@Module({
  imports: [JwtModule.register({}), MailModule],
  controllers: [
    SignUpController,
    VerifySignUpCodeController,
    SignInController,
    VerifySignInCodeController,
    RefreshTokenController,
    LogOutController,
    ForgotPasswordController,
    ResetPasswordController,
    ResendVerificationCodeController,
  ],
  providers: [
    SignUpService,
    SignInService,
    VerifySignUpCodeService,
    VerifySignInCodeService,
    LogOutService,
    RefreshTokenService,
    ForgotPasswordService,
    ResetPasswordService,
    ResendVerificationCodeService,
    PasswordService,
    TokenService,
    SessionService,
    VerificationCodeService,
    RefreshTokenCookieService,
  ],
})
export class AuthModule {}
