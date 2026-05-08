import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AppService {
  constructor(private readonly configService: ConfigService) {}

  getAppMessage(): { message: string } {
    const port = this.configService.get<number>('app.port') ?? 8080;

    return {
      message: `The Nest + Fastify application is running on port ${port}`,
    };
  }
}
