import {
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { REFRESH_TOKEN_COOKIE } from '../constants/auth.constants';
import { LogOutService } from '../services/log-out.service';
import { RefreshTokenCookieService } from '../services/refresh-token-cookie.service';
import type { FastifyReply } from 'fastify';
import type { AuthenticatedRequest } from '../../../common/types/authenticated-request.type';
import type { AuthResponse } from '../types/auth-response.type';

@Controller('auth')
export class LogOutController {
  constructor(
    private readonly logOutService: LogOutService,
    private readonly refreshTokenCookieService: RefreshTokenCookieService,
  ) {}

  @Post('log-out')
  @HttpCode(HttpStatus.OK)
  async logOut(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthResponse> {
    const refreshToken = request.cookies[REFRESH_TOKEN_COOKIE.name];

    const response = await this.logOutService.logOut(refreshToken);

    this.refreshTokenCookieService.clear(reply);

    return response;
  }
}
