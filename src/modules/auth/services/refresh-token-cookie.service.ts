import '@fastify/cookie';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { REFRESH_TOKEN_COOKIE } from '../constants/auth.constants';
import type { FastifyReply } from 'fastify';

@Injectable()
export class RefreshTokenCookieService {
  constructor(private readonly configService: ConfigService) {}

  set(reply: FastifyReply, refreshToken: string): void {
    const isProduction = this.isProduction();

    reply.setCookie(REFRESH_TOKEN_COOKIE.name, refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: REFRESH_TOKEN_COOKIE.path,
      maxAge: REFRESH_TOKEN_COOKIE.maxAgeSeconds,
    });
  }

  clear(reply: FastifyReply): void {
    reply.clearCookie(REFRESH_TOKEN_COOKIE.name, {
      path: REFRESH_TOKEN_COOKIE.path,
    });
  }

  private isProduction(): boolean {
    return this.configService.get<string>('app.nodeEnv') === 'production';
  }
}
