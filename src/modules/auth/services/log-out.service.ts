import { Injectable } from '@nestjs/common';
import { AUTH_MESSAGES } from '../constants/auth.constants';
import { SessionService } from './session.service';
import { TokenService } from './token.service';
import type { AuthResponse } from '../types/auth-response.type';
import type { JwtPayload } from '../types/jwt-payload.type';

@Injectable()
export class LogOutService {
  constructor(
    private readonly sessionService: SessionService,
    private readonly tokenService: TokenService,
  ) {}

  async logOut(refreshToken?: string): Promise<AuthResponse> {
    if (!refreshToken) {
      return this.createSuccessResponse();
    }

    let payload: JwtPayload;

    try {
      payload = await this.tokenService.verifyRefreshToken(refreshToken);
    } catch {
      return this.createSuccessResponse();
    }

    await this.sessionService.clearRefreshToken(payload.sub);

    return this.createSuccessResponse();
  }

  private createSuccessResponse(): AuthResponse {
    return {
      status: 200,
      message: AUTH_MESSAGES.loggedOut,
    };
  }
}
