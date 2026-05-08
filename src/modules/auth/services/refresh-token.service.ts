import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AUTH_MESSAGES } from '../constants/auth.constants';
import { SessionService } from './session.service';
import { TokenService } from './token.service';
import type { AuthSessionResponse } from '../types/auth-session-response.type';

@Injectable()
export class RefreshTokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessionService: SessionService,
    private readonly tokenService: TokenService,
  ) {}

  async refreshToken(refreshToken?: string): Promise<AuthSessionResponse> {
    if (!refreshToken) {
      throw new UnauthorizedException(AUTH_MESSAGES.refreshTokenNotFound);
    }

    const payload = await this.tokenService.verifyRefreshToken(refreshToken);

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user || !user.refreshTokenHash) {
      throw new UnauthorizedException(AUTH_MESSAGES.invalidRefreshToken);
    }

    const isRefreshValid = await this.sessionService.isRefreshTokenValid(
      user.refreshTokenHash,
      refreshToken,
    );

    if (!isRefreshValid) {
      throw new UnauthorizedException(AUTH_MESSAGES.invalidRefreshToken);
    }

    return this.sessionService.createSession(
      user,
      AUTH_MESSAGES.tokenRefreshed,
    );
  }
}
