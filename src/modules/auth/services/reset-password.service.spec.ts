jest.mock('../../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { BadRequestException } from '@nestjs/common';
import { ResetPasswordService } from './reset-password.service';
import { AUTH_MESSAGES } from '../constants/auth.constants';
import type { PrismaService } from '../../prisma/prisma.service';
import type { PasswordService } from './password.service';
import type { VerificationCodeService } from './verification-code.service';

describe('ResetPasswordService', () => {
  const expiresAt = new Date('2026-04-27T12:00:00.000Z');
  const dto = {
    email: ' User@Example.com ',
    code: '123456',
    newPassword: 'NewPassword1!',
    confirmPassword: 'NewPassword1!',
  };

  let prisma: {
    user: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let passwordService: {
    hash: jest.Mock;
  };
  let verificationCodeService: {
    isExpired: jest.Mock;
    isCodeValid: jest.Mock;
  };
  let service: ResetPasswordService;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    passwordService = {
      hash: jest.fn().mockResolvedValue('new-password-hash'),
    };
    verificationCodeService = {
      isExpired: jest.fn().mockReturnValue(false),
      isCodeValid: jest.fn().mockResolvedValue(true),
    };

    service = new ResetPasswordService(
      prisma as unknown as PrismaService,
      passwordService as unknown as PasswordService,
      verificationCodeService as unknown as VerificationCodeService,
    );
  });

  it('rejects when the new password confirmation does not match', async () => {
    await expect(
      service.resetPassword({
        ...dto,
        confirmPassword: 'DifferentPassword1!',
      }),
    ).rejects.toThrow(
      new BadRequestException(AUTH_MESSAGES.passwordsDoNotMatch),
    );

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('resets the password and invalidates reset code, sign-in code and refresh token', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-id',
      email: 'user@example.com',
      passwordResetCode: 'hashed-code',
      passwordResetCodeExpiresAt: expiresAt,
    });
    prisma.user.update.mockResolvedValue({});

    await expect(service.resetPassword(dto)).resolves.toEqual({
      status: 200,
      message: AUTH_MESSAGES.passwordReset,
    });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'user@example.com' },
    });
    expect(verificationCodeService.isExpired).toHaveBeenCalledWith(expiresAt);
    expect(verificationCodeService.isCodeValid).toHaveBeenCalledWith(
      'hashed-code',
      dto.code,
    );
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-id' },
      data: {
        passwordHash: 'new-password-hash',
        passwordResetCode: null,
        passwordResetCodeExpiresAt: null,
        signInVerificationCode: null,
        signInCodeExpiresAt: null,
        refreshTokenHash: null,
      },
    });
  });
});
