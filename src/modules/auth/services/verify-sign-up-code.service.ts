import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { MailService } from '../../mail/mail.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AUTH_MESSAGES } from '../constants/auth.constants';
import { VerifyCodeDto } from '../dto/verify-code.dto';
import { normalizeEmail } from '../utils/normalize-email.util';
import { SessionService } from './session.service';
import { VerificationCodeService } from './verification-code.service';
import type { AuthSessionResponse } from '../types/auth-session-response.type';

@Injectable()
export class VerifySignUpCodeService {
  private readonly logger = new Logger(VerifySignUpCodeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly sessionService: SessionService,
    private readonly verificationCodeService: VerificationCodeService,
  ) {}

  async verifySignUpCode(dto: VerifyCodeDto): Promise<AuthSessionResponse> {
    const email = normalizeEmail(dto.email);

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new BadRequestException(AUTH_MESSAGES.invalidVerificationData);
    }

    if (user.isEmailVerified) {
      throw new BadRequestException(AUTH_MESSAGES.emailAlreadyVerified);
    }

    if (!user.emailVerificationCode || !user.emailCodeExpiresAt) {
      throw new BadRequestException(AUTH_MESSAGES.verificationCodeNotFound);
    }

    if (this.verificationCodeService.isExpired(user.emailCodeExpiresAt)) {
      await this.clearSignUpCode(user.id);
      throw new BadRequestException(AUTH_MESSAGES.verificationCodeExpired);
    }

    const isCodeValid = await this.verificationCodeService.isCodeValid(
      user.emailVerificationCode,
      dto.code,
    );

    if (!isCodeValid) {
      throw new BadRequestException(AUTH_MESSAGES.invalidVerificationCode);
    }

    const verifiedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        isEmailVerified: true,
        emailVerificationCode: null,
        emailCodeExpiresAt: null,
      },
    });

    const session = await this.sessionService.createSession(
      verifiedUser,
      AUTH_MESSAGES.signUpVerified,
    );

    await this.sendWelcomeEmail(verifiedUser.email, verifiedUser.firstName);

    return session;
  }

  private async sendWelcomeEmail(
    email: string,
    firstName: string,
  ): Promise<void> {
    try {
      await this.mailService.sendWelcomeEmail(email, firstName);
    } catch (error: unknown) {
      this.logger.warn(
        error instanceof Error
          ? `Welcome email could not be sent: ${error.message}`
          : 'Welcome email could not be sent',
      );
    }
  }

  private async clearSignUpCode(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        emailVerificationCode: null,
        emailCodeExpiresAt: null,
      },
    });
  }
}
