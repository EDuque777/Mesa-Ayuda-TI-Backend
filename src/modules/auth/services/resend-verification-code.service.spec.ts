jest.mock('../../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { BadRequestException } from '@nestjs/common';
import { ResendVerificationCodeService } from './resend-verification-code.service';
import { AUTH_MESSAGES } from '../constants/auth.constants';
import type { MailService } from '../../mail/mail.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { VerificationCodeService } from './verification-code.service';

describe('ResendVerificationCodeService', () => {
  const code = '123456';
  const expiresAt = new Date('2026-05-23T12:00:00.000Z');

  let prisma: {
    user: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let mailService: {
    sendSignUpVerificationCode: jest.Mock;
  };
  let verificationCodeService: {
    createVerificationCode: jest.Mock;
    hashCode: jest.Mock;
  };
  let service: ResendVerificationCodeService;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    mailService = {
      sendSignUpVerificationCode: jest.fn(),
    };
    verificationCodeService = {
      createVerificationCode: jest.fn().mockReturnValue({ code, expiresAt }),
      hashCode: jest.fn().mockResolvedValue('hashed-code'),
    };

    service = new ResendVerificationCodeService(
      prisma as unknown as PrismaService,
      mailService as unknown as MailService,
      verificationCodeService as unknown as VerificationCodeService,
    );
  });

  it('rejects when the user does not exist', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.resendVerificationCode({ email: 'missing@example.com' }),
    ).rejects.toThrow(
      new BadRequestException(AUTH_MESSAGES.invalidVerificationData),
    );

    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(mailService.sendSignUpVerificationCode).not.toHaveBeenCalled();
  });

  it('rejects when the email is already verified', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-id',
      email: 'user@example.com',
      isEmailVerified: true,
    });

    await expect(
      service.resendVerificationCode({ email: 'user@example.com' }),
    ).rejects.toThrow(
      new BadRequestException(AUTH_MESSAGES.emailAlreadyVerified),
    );

    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(mailService.sendSignUpVerificationCode).not.toHaveBeenCalled();
  });

  it('stores a new sign-up verification code and sends it when email is pending verification', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-id',
      email: 'user@example.com',
      isEmailVerified: false,
    });
    prisma.user.update.mockResolvedValue({});
    mailService.sendSignUpVerificationCode.mockResolvedValue(undefined);

    await expect(
      service.resendVerificationCode({ email: ' User@Example.com ' }),
    ).resolves.toEqual({
      status: 200,
      message: AUTH_MESSAGES.verificationCodeResent,
    });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'user@example.com' },
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-id' },
      data: {
        emailVerificationCode: 'hashed-code',
        emailCodeExpiresAt: expiresAt,
      },
    });
    expect(mailService.sendSignUpVerificationCode).toHaveBeenCalledWith(
      'user@example.com',
      code,
      3,
    );
  });
});
