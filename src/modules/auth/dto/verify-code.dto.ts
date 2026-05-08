import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';

export class VerifyCodeDto {
  @IsEmail()
  @MaxLength(150)
  email!: string;

  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, {
    message: 'Verification code must contain exactly six digits',
  })
  code!: string;
}
