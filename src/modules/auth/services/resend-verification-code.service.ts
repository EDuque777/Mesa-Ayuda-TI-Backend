import { BadRequestException, Injectable } from '@nestjs/common';
import { MailService } from '../../mail/mail.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AUTH_MESSAGES,
  EMAIL_VERIFICATION_CODE_EXPIRATION_MINUTES,
} from '../constants/auth.constants';
import { ResendVerificationCodeDto } from '../dto/resend-verification-code.dto';
import { normalizeEmail } from '../utils/normalize-email.util';
import { VerificationCodeService } from './verification-code.service';
import type { AuthResponse } from '../types/auth-response.type';

@Injectable()
export class ResendVerificationCodeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly verificationCodeService: VerificationCodeService,
  ) {}

  async resendVerificationCode(
    dto: ResendVerificationCodeDto,
  ): Promise<AuthResponse> {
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

    const { code, expiresAt } =
      this.verificationCodeService.createVerificationCode();

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerificationCode:
          await this.verificationCodeService.hashCode(code),
        emailCodeExpiresAt: expiresAt,
      },
    });

    await this.mailService.sendSignUpVerificationCode(
      user.email,
      code,
      EMAIL_VERIFICATION_CODE_EXPIRATION_MINUTES,
    );

    return {
      status: 200,
      message: AUTH_MESSAGES.verificationCodeResent,
    };
  }
}
