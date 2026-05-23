import { IsEmail, MaxLength } from 'class-validator';

export class ResendVerificationCodeDto {
  @IsEmail()
  @MaxLength(150)
  email!: string;
}
