import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AUTH_MESSAGES } from '../constants/auth.constants';
import type { JwtSignOptions } from '@nestjs/jwt';
import type { JwtPayload } from '../types/jwt-payload.type';
import type { UserRole } from '../../../generated/prisma/enums';

type JwtExpiresIn = NonNullable<JwtSignOptions['expiresIn']>;

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async generateAccessToken(
    userId: string,
    email: string,
    role: UserRole,
  ): Promise<string> {
    return this.signToken(userId, email, role, {
      secretKey: 'jwt.accessSecret',
      expiresInKey: 'jwt.accessExpiresIn',
    });
  }

  async generateRefreshToken(
    userId: string,
    email: string,
    role: UserRole,
  ): Promise<string> {
    return this.signToken(userId, email, role, {
      secretKey: 'jwt.refreshSecret',
      expiresInKey: 'jwt.refreshExpiresIn',
    });
  }

  async verifyRefreshToken(refreshToken: string): Promise<JwtPayload> {
    try {
      return await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.getConfigString('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException(AUTH_MESSAGES.invalidRefreshToken);
    }
  }

  private async signToken(
    userId: string,
    email: string,
    role: UserRole,
    options: {
      secretKey: string;
      expiresInKey: string;
    },
  ): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: userId,
        email,
        role,
      },
      {
        secret: this.getConfigString(options.secretKey),
        expiresIn: this.getJwtExpiresIn(options.expiresInKey),
      },
    );
  }

  private getConfigString(key: string): string {
    return this.configService.getOrThrow<string>(key);
  }

  private getJwtExpiresIn(key: string): JwtExpiresIn {
    return this.configService.getOrThrow<JwtExpiresIn>(key);
  }
}
