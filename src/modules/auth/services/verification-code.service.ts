import { Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { EMAIL_VERIFICATION_CODE_EXPIRATION_MINUTES } from '../constants/auth.constants';
import { PasswordService } from './password.service';

@Injectable()
export class VerificationCodeService {
  constructor(private readonly passwordService: PasswordService) {}

  createVerificationCode(
    expiresInMinutes = EMAIL_VERIFICATION_CODE_EXPIRATION_MINUTES,
  ): { code: string; expiresAt: Date } {
    return {
      code: randomInt(100000, 1000000).toString(),
      expiresAt: this.getCodeExpirationDate(expiresInMinutes),
    };
  }

  async hashCode(code: string): Promise<string> {
    return this.passwordService.hash(code);
  }

  async isCodeValid(storedCode: string, code: string): Promise<boolean> {
    const isHashValid = await this.passwordService.verify(storedCode, code);

    return isHashValid || storedCode === code;
  }

  isExpired(expiresAt: Date): boolean {
    return expiresAt < new Date();
  }

  private getCodeExpirationDate(expiresInMinutes: number): Date {
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + expiresInMinutes);
    return expiresAt;
  }
}
