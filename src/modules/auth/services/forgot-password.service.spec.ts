jest.mock('../../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { ForgotPasswordService } from './forgot-password.service';
import { AUTH_MESSAGES } from '../constants/auth.constants';
import type { MailService } from '../../mail/mail.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { VerificationCodeService } from './verification-code.service';

describe('ForgotPasswordService', () => {
  const code = '123456';
  const expiresAt = new Date('2026-04-27T12:00:00.000Z');

  let prisma: {
    user: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let mailService: {
    sendPasswordResetCode: jest.Mock;
  };
  let verificationCodeService: {
    createVerificationCode: jest.Mock;
    hashCode: jest.Mock;
  };
  let service: ForgotPasswordService;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    mailService = {
      sendPasswordResetCode: jest.fn(),
    };
    verificationCodeService = {
      createVerificationCode: jest.fn().mockReturnValue({ code, expiresAt }),
      hashCode: jest.fn().mockResolvedValue('hashed-code'),
    };

    service = new ForgotPasswordService(
      prisma as unknown as PrismaService,
      mailService as unknown as MailService,
      verificationCodeService as unknown as VerificationCodeService,
    );
  });

  it('returns a generic success response when the user does not exist', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.forgotPassword({ email: 'missing@example.com' }),
    ).resolves.toEqual({
      status: 200,
      message: AUTH_MESSAGES.passwordResetCodeSent,
    });

    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(mailService.sendPasswordResetCode).not.toHaveBeenCalled();
  });

  it('stores a hashed reset code and sends the reset email when the user exists', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-id',
      email: 'user@example.com',
    });
    prisma.user.update.mockResolvedValue({});
    mailService.sendPasswordResetCode.mockResolvedValue(undefined);

    await expect(
      service.forgotPassword({ email: ' User@Example.com ' }),
    ).resolves.toEqual({
      status: 200,
      message: AUTH_MESSAGES.passwordResetCodeSent,
    });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'user@example.com' },
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-id' },
      data: {
        passwordResetCode: 'hashed-code',
        passwordResetCodeExpiresAt: expiresAt,
      },
    });
    expect(mailService.sendPasswordResetCode).toHaveBeenCalledWith(
      'user@example.com',
      code,
      3,
    );
  });
});
