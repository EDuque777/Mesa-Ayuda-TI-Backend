import {
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { REFRESH_TOKEN_COOKIE } from '../constants/auth.constants';
import { RefreshTokenCookieService } from '../services/refresh-token-cookie.service';
import { RefreshTokenService } from '../services/refresh-token.service';
import type { FastifyReply } from 'fastify';
import type { AuthenticatedRequest } from '../../../common/types/authenticated-request.type';
import type { AuthResponse } from '../types/auth-response.type';

@Controller('auth')
export class RefreshTokenController {
  constructor(
    private readonly refreshTokenService: RefreshTokenService,
    private readonly refreshTokenCookieService: RefreshTokenCookieService,
  ) {}

  @Post('refresh-token')
  @HttpCode(HttpStatus.OK)
  async refreshToken(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthResponse> {
    const refreshToken = request.cookies[REFRESH_TOKEN_COOKIE.name];

    const { response, refreshToken: newRefreshToken } =
      await this.refreshTokenService.refreshToken(refreshToken);

    this.refreshTokenCookieService.set(reply, newRefreshToken);

    return response;
  }
}
