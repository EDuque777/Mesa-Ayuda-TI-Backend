import { Injectable, Logger } from '@nestjs/common';
import { MailService } from '../../mail/mail.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AUTH_MESSAGES,
  PASSWORD_RESET_CODE_EXPIRATION_MINUTES,
} from '../constants/auth.constants';
import { ForgotPasswordDto } from '../dto/forgot-password.dto';
import { normalizeEmail } from '../utils/normalize-email.util';
import { VerificationCodeService } from './verification-code.service';
import type { AuthResponse } from '../types/auth-response.type';

@Injectable()
export class ForgotPasswordService {
  private readonly logger = new Logger(ForgotPasswordService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly verificationCodeService: VerificationCodeService,
  ) {}

  async forgotPassword(dto: ForgotPasswordDto): Promise<AuthResponse> {
    const email = normalizeEmail(dto.email);

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return this.createSuccessResponse();
    }

    const { code, expiresAt } =
      this.verificationCodeService.createVerificationCode(
        PASSWORD_RESET_CODE_EXPIRATION_MINUTES,
      );

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetCode: await this.verificationCodeService.hashCode(code),
        passwordResetCodeExpiresAt: expiresAt,
      },
    });

    await this.sendPasswordResetCode(user.email, code);

    return this.createSuccessResponse();
  }

  private async sendPasswordResetCode(
    email: string,
    code: string,
  ): Promise<void> {
    try {
      await this.mailService.sendPasswordResetCode(
        email,
        code,
        PASSWORD_RESET_CODE_EXPIRATION_MINUTES,
      );
    } catch (error: unknown) {
      this.logger.warn(
        error instanceof Error
          ? `Password reset email could not be sent: ${error.message}`
          : 'Password reset email could not be sent',
      );
    }
  }

  private createSuccessResponse(): AuthResponse {
    return {
      status: 200,
      message: AUTH_MESSAGES.passwordResetCodeSent,
    };
  }
}
