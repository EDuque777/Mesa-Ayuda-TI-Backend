import { escapeHtml } from '../helpers/escape-html.helper';
import { renderMjml } from '../helpers/render-mjml.helper';
import { buildBaseEmailLayout } from '../layouts/base-email.layout';
import type { EmailTemplate } from '../email-template.types';

export type WelcomeTemplateParams = Readonly<{
  firstName: string;
}>;

export async function renderWelcomeTemplate({
  firstName,
}: WelcomeTemplateParams): Promise<EmailTemplate> {
  const subject = 'Bienvenido a Mesa de Ayuda TI';
  const html = await renderMjml(
    buildBaseEmailLayout({
      title: subject,
      preview: 'Tu cuenta fue verificada correctamente.',
      content: `
        <mj-column>
          <mj-text color="#0f172a" font-size="22px" font-weight="700" line-height="28px" padding-bottom="12px">
            Bienvenido, ${escapeHtml(firstName)}
          </mj-text>
          <mj-text padding-bottom="12px">
            Tu cuenta fue verificada correctamente.
          </mj-text>
          <mj-text>
            Ya puedes usar la aplicacion de Mesa de Ayuda TI.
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
