import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { mapAuthUser } from '../utils/auth-user.mapper';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import type { AuthSessionResponse } from '../types/auth-session-response.type';
import type { AuthUserSource } from '../types/auth-user-source.type';

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
  ) {}

  async createSession(
    user: AuthUserSource,
    message: string,
  ): Promise<AuthSessionResponse> {
    const accessToken = await this.tokenService.generateAccessToken(
      user.id,
      user.email,
      user.role,
    );
    const refreshToken = await this.tokenService.generateRefreshToken(
      user.id,
      user.email,
      user.role,
    );

    await this.storeRefreshToken(user.id, refreshToken);

    return {
      refreshToken,
      response: {
        status: 200,
        message,
        accessToken,
        user: mapAuthUser(user),
      },
    };
  }

  async storeRefreshToken(userId: string, refreshToken: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        refreshTokenHash: await this.passwordService.hash(refreshToken),
      },
    });
  }

  async clearRefreshToken(userId: string): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id: userId },
      data: {
        refreshTokenHash: null,
      },
    });
  }

  async isRefreshTokenValid(
    refreshTokenHash: string,
    refreshToken: string,
  ): Promise<boolean> {
    return this.passwordService.verify(refreshTokenHash, refreshToken);
  }
}
