import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AUTH_MESSAGES } from '../constants/auth.constants';
import { ResetPasswordDto } from '../dto/reset-password.dto';
import { normalizeEmail } from '../utils/normalize-email.util';
import { PasswordService } from './password.service';
import { VerificationCodeService } from './verification-code.service';
import type { AuthResponse } from '../types/auth-response.type';

@Injectable()
export class ResetPasswordService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly verificationCodeService: VerificationCodeService,
  ) {}

  async resetPassword(dto: ResetPasswordDto): Promise<AuthResponse> {
    const email = normalizeEmail(dto.email);

    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException(AUTH_MESSAGES.passwordsDoNotMatch);
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new BadRequestException(AUTH_MESSAGES.invalidVerificationData);
    }

    if (!user.passwordResetCode || !user.passwordResetCodeExpiresAt) {
      throw new BadRequestException(AUTH_MESSAGES.verificationCodeNotFound);
    }

    if (
      this.verificationCodeService.isExpired(user.passwordResetCodeExpiresAt)
    ) {
      await this.clearPasswordResetCode(user.id);
      throw new BadRequestException(AUTH_MESSAGES.verificationCodeExpired);
    }

    const isCodeValid = await this.verificationCodeService.isCodeValid(
      user.passwordResetCode,
      dto.code,
    );

    if (!isCodeValid) {
      throw new BadRequestException(AUTH_MESSAGES.invalidVerificationCode);
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await this.passwordService.hash(dto.newPassword),
        passwordResetCode: null,
        passwordResetCodeExpiresAt: null,
        signInVerificationCode: null,
        signInCodeExpiresAt: null,
        refreshTokenHash: null,
      },
    });

    return {
      status: 200,
      message: AUTH_MESSAGES.passwordReset,
    };
  }

  private async clearPasswordResetCode(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordResetCode: null,
        passwordResetCodeExpiresAt: null,
      },
    });
  }
}
