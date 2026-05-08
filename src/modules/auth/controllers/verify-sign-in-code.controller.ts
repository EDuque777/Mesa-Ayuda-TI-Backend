import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import { VerifyCodeDto } from '../dto/verify-code.dto';
import { RefreshTokenCookieService } from '../services/refresh-token-cookie.service';
import { VerifySignInCodeService } from '../services/verify-sign-in-code.service';
import type { FastifyReply } from 'fastify';
import type { AuthResponse } from '../types/auth-response.type';

@Controller('auth')
export class VerifySignInCodeController {
  constructor(
    private readonly verifySignInCodeService: VerifySignInCodeService,
    private readonly refreshTokenCookieService: RefreshTokenCookieService,
  ) {}

  @Post('verify-sign-in-code')
  @HttpCode(HttpStatus.OK)
  async verifySignInCode(
    @Body() dto: VerifyCodeDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthResponse> {
    const { response, refreshToken } =
      await this.verifySignInCodeService.verifySignInCode(dto);

    this.refreshTokenCookieService.set(reply, refreshToken);

    return response;
  }
}
