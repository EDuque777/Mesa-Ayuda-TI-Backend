import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import {
  renderPasswordResetTemplate,
  renderSignInSuccessTemplate,
  renderSignInVerificationTemplate,
  renderSignUpVerificationTemplate,
  renderWelcomeTemplate,
} from './templates';
import type { Transporter } from 'nodemailer';
import type { EmailTemplate } from './templates';

type SendMailOptions = {
  to: string;
  subject: string;
  html: string;
};

@Injectable()
export class MailService {
  private readonly transporter: Transporter;

  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.getOrThrow<string>('email.host'),
      port: this.configService.getOrThrow<number>('email.port'),
      secure: this.configService.getOrThrow<boolean>('email.secure'),
      auth: {
        user: this.configService.getOrThrow<string>('email.user'),
        pass: this.configService.getOrThrow<string>('email.password'),
      },
    });
  }

  async sendVerificationCode(
    email: string,
    code: string,
    expiresInMinutes = 3,
  ): Promise<void> {
    return this.sendSignUpVerificationCode(email, code, expiresInMinutes);
  }

  async sendSignUpVerificationCode(
    email: string,
    code: string,
    expiresInMinutes = 3,
  ): Promise<void> {
    await this.renderAndSendMail(email, () =>
      renderSignUpVerificationTemplate({
        code,
        expiresInMinutes,
      }),
    );
  }

  async sendWelcomeEmail(email: string, firstName: string): Promise<void> {
    await this.renderAndSendMail(email, () =>
      renderWelcomeTemplate({ firstName }),
    );
  }

  async sendSignInVerificationCode(
    email: string,
    code: string,
    expiresInMinutes = 3,
  ): Promise<void> {
    await this.renderAndSendMail(email, () =>
      renderSignInVerificationTemplate({
        code,
        expiresInMinutes,
      }),
    );
  }

  async sendPasswordResetCode(
    email: string,
    code: string,
    expiresInMinutes = 3,
  ): Promise<void> {
    await this.renderAndSendMail(email, () =>
      renderPasswordResetTemplate({
        code,
        expiresInMinutes,
      }),
    );
  }

  async sendSignInSuccessNotification(
    email: string,
    firstName: string,
  ): Promise<void> {
    await this.renderAndSendMail(email, () =>
      renderSignInSuccessTemplate({ firstName }),
    );
  }

  private async renderAndSendMail(
    to: string,
    renderTemplate: () => Promise<EmailTemplate>,
  ): Promise<void> {
    try {
      const template = await renderTemplate();

      await this.sendMail({
        to,
        ...template,
      });
    } catch {
      throw new InternalServerErrorException(
        'Error sending verification email',
      );
    }
  }

  private async sendMail(options: SendMailOptions): Promise<void> {
    await this.transporter.sendMail({
      from: this.configService.getOrThrow<string>('email.from'),
      to: options.to,
      subject: options.subject,
      html: options.html,
    });
  }
}
