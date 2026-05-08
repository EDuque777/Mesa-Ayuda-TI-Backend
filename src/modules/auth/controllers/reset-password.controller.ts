import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ResetPasswordDto } from '../dto/reset-password.dto';
import { ResetPasswordService } from '../services/reset-password.service';
import type { AuthResponse } from '../types/auth-response.type';

@Controller('auth')
export class ResetPasswordController {
  constructor(private readonly resetPasswordService: ResetPasswordService) {}

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<AuthResponse> {
    return this.resetPasswordService.resetPassword(dto);
  }
}
