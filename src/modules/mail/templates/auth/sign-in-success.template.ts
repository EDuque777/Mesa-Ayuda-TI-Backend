import { escapeHtml } from '../helpers/escape-html.helper';
import { renderMjml } from '../helpers/render-mjml.helper';
import { buildBaseEmailLayout } from '../layouts/base-email.layout';
import type { EmailTemplate } from '../email-template.types';

export type SignInSuccessTemplateParams = Readonly<{
  firstName: string;
}>;

export async function renderSignInSuccessTemplate({
  firstName,
}: SignInSuccessTemplateParams): Promise<EmailTemplate> {
  const subject = 'Inicio de sesion exitoso';
  const html = await renderMjml(
    buildBaseEmailLayout({
      title: subject,
      preview: 'Se inicio sesion correctamente en tu cuenta.',
      content: `
        <mj-column>
          <mj-text color="#0f172a" font-size="22px" font-weight="700" line-height="28px" padding-bottom="12px">
            Hola, ${escapeHtml(firstName)}
          </mj-text>
          <mj-text padding-bottom="12px">
            Se inicio sesion correctamente en tu cuenta.
          </mj-text>
          <mj-text>
            Si no fuiste tu, cambia tu contrasena cuanto antes.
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
