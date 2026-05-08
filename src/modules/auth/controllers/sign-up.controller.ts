import { Body, Controller, Post } from '@nestjs/common';
import { SignUpDto } from '../dto/sign-up.dto';
import { SignUpService } from '../services/sign-up.service';
import type { AuthResponse } from '../types/auth-response.type';

@Controller('auth')
export class SignUpController {
  constructor(private readonly signUpService: SignUpService) {}

  @Post('sign-up')
  async signUp(@Body() dto: SignUpDto): Promise<AuthResponse> {
    return this.signUpService.signUp(dto);
  }
}
