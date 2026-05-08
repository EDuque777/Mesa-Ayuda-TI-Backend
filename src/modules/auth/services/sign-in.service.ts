import { Injectable, UnauthorizedException } from '@nestjs/common';
import { MailService } from '../../mail/mail.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AUTH_MESSAGES,
  EMAIL_VERIFICATION_CODE_EXPIRATION_MINUTES,
} from '../constants/auth.constants';
import { SignInDto } from '../dto/sign-in.dto';
import { normalizeEmail } from '../utils/normalize-email.util';
import { PasswordService } from './password.service';
import { VerificationCodeService } from './verification-code.service';
import type { AuthResponse } from '../types/auth-response.type';

@Injectable()
export class SignInService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly passwordService: PasswordService,
    private readonly verificationCodeService: VerificationCodeService,
  ) {}

  async signIn(dto: SignInDto): Promise<AuthResponse> {
    const email = normalizeEmail(dto.email);

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException(AUTH_MESSAGES.invalidCredentials);
    }

    const isPasswordValid = await this.passwordService.verify(
      user.passwordHash,
      dto.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException(AUTH_MESSAGES.invalidCredentials);
    }

    if (!user.isEmailVerified) {
      throw new UnauthorizedException(AUTH_MESSAGES.emailNotVerified);
    }

    const { code, expiresAt } =
      this.verificationCodeService.createVerificationCode();

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        signInVerificationCode:
          await this.verificationCodeService.hashCode(code),
        signInCodeExpiresAt: expiresAt,
      },
    });

    await this.mailService.sendSignInVerificationCode(
      user.email,
      code,
      EMAIL_VERIFICATION_CODE_EXPIRATION_MINUTES,
    );

    return {
      status: 200,
      message: AUTH_MESSAGES.signInCodeSent,
    };
  }
}
