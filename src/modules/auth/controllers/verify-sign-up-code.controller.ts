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
import { VerifySignUpCodeService } from '../services/verify-sign-up-code.service';
import type { FastifyReply } from 'fastify';
import type { AuthResponse } from '../types/auth-response.type';

@Controller('auth')
export class VerifySignUpCodeController {
  constructor(
    private readonly verifySignUpCodeService: VerifySignUpCodeService,
    private readonly refreshTokenCookieService: RefreshTokenCookieService,
  ) {}

  @Post('verify-sign-up-code')
  @HttpCode(HttpStatus.OK)
  async verifySignUpCode(
    @Body() dto: VerifyCodeDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthResponse> {
    return this.verify(dto, reply);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(
    @Body() dto: VerifyCodeDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthResponse> {
    return this.verify(dto, reply);
  }

  private async verify(
    dto: VerifyCodeDto,
    reply: FastifyReply,
  ): Promise<AuthResponse> {
    const { response, refreshToken } =
      await this.verifySignUpCodeService.verifySignUpCode(dto);

    this.refreshTokenCookieService.set(reply, refreshToken);

    return response;
  }
}
