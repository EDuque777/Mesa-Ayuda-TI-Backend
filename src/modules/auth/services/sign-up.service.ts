import { BadRequestException, Injectable } from '@nestjs/common';
import { MailService } from '../../mail/mail.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '../../../generated/prisma/enums';
import {
  AUTH_MESSAGES,
  EMAIL_VERIFICATION_CODE_EXPIRATION_MINUTES,
} from '../constants/auth.constants';
import { SignUpDto } from '../dto/sign-up.dto';
import { normalizeEmail } from '../utils/normalize-email.util';
import { PasswordService } from './password.service';
import { VerificationCodeService } from './verification-code.service';
import type { AuthResponse } from '../types/auth-response.type';

@Injectable()
export class SignUpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly passwordService: PasswordService,
    private readonly verificationCodeService: VerificationCodeService,
  ) {}

  async signUp(dto: SignUpDto): Promise<AuthResponse> {
    const email = normalizeEmail(dto.email);

    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException(AUTH_MESSAGES.passwordsDoNotMatch);
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      if (!existingUser.isEmailVerified) {
        throw new BadRequestException(AUTH_MESSAGES.emailPendingVerification);
      }

      throw new BadRequestException(AUTH_MESSAGES.emailAlreadyRegistered);
    }

    const passwordHash = await this.passwordService.hash(dto.password);
    const { code, expiresAt } =
      this.verificationCodeService.createVerificationCode();

    await this.prisma.user.create({
      data: {
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        email,
        passwordHash,
        role: UserRole.USER,
        emailVerificationCode:
          await this.verificationCodeService.hashCode(code),
        emailCodeExpiresAt: expiresAt,
        signInVerificationCode: null,
        signInCodeExpiresAt: null,
        refreshTokenHash: null,
      },
    });

    await this.mailService.sendSignUpVerificationCode(
      email,
      code,
      EMAIL_VERIFICATION_CODE_EXPIRATION_MINUTES,
    );

    return {
      status: 201,
      message: AUTH_MESSAGES.userRegistered,
    };
  }
}
