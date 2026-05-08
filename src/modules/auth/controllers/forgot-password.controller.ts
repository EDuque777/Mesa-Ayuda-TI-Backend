import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ForgotPasswordDto } from '../dto/forgot-password.dto';
import { ForgotPasswordService } from '../services/forgot-password.service';
import type { AuthResponse } from '../types/auth-response.type';

@Controller('auth')
export class ForgotPasswordController {
  constructor(private readonly forgotPasswordService: ForgotPasswordService) {}

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<AuthResponse> {
    return this.forgotPasswordService.forgotPassword(dto);
  }
}
