import { escapeHtml } from '../helpers/escape-html.helper';
import { renderMjml } from '../helpers/render-mjml.helper';
import { buildBaseEmailLayout } from '../layouts/base-email.layout';
import type { EmailTemplate } from '../email-template.types';

export type SignInVerificationTemplateParams = Readonly<{
  code: string;
  expiresInMinutes: number;
}>;

export async function renderSignInVerificationTemplate({
  code,
  expiresInMinutes,
}: SignInVerificationTemplateParams): Promise<EmailTemplate> {
  const subject = 'Codigo de verificacion de inicio de sesion';
  const html = await renderMjml(
    buildBaseEmailLayout({
      title: subject,
      preview: 'Usa este codigo para completar el inicio de sesion.',
      content: `
        <mj-column>
          <mj-text color="#0f172a" font-size="22px" font-weight="700" line-height="28px" padding-bottom="12px">
            Verificacion de inicio de sesion
          </mj-text>
          <mj-text padding-bottom="16px">
            Tu codigo para iniciar sesion es:
          </mj-text>
          <mj-text align="center" color="#0f172a" font-size="32px" font-weight="700" line-height="40px" padding="10px 0 18px">
            ${escapeHtml(code)}
          </mj-text>
          <mj-text>
            Este codigo expira en ${expiresInMinutes} minutos.
          </mj-text>
        </mj-column>
      `,
    }),
  );

  return {
    subject,
    html,
  };
}
