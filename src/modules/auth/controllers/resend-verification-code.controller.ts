import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ResendVerificationCodeDto } from '../dto/resend-verification-code.dto';
import { ResendVerificationCodeService } from '../services/resend-verification-code.service';
import type { AuthResponse } from '../types/auth-response.type';

@Controller('auth')
export class ResendVerificationCodeController {
  constructor(
    private readonly resendVerificationCodeService: ResendVerificationCodeService,
  ) {}

  @Post('resend-verification-code')
  @HttpCode(HttpStatus.OK)
  async resendVerificationCode(
    @Body() dto: ResendVerificationCodeDto,
  ): Promise<AuthResponse> {
    return this.resendVerificationCodeService.resendVerificationCode(dto);
  }
}
