import { escapeHtml } from '../helpers/escape-html.helper';

export type BaseEmailLayoutParams = Readonly<{
  title: string;
  preview: string;
  content: string;
}>;

export function buildBaseEmailLayout({
  title,
  preview,
  content,
}: BaseEmailLayoutParams): string {
  return `
    <mjml>
      <mj-head>
        <mj-title>${escapeHtml(title)}</mj-title>
        <mj-preview>${escapeHtml(preview)}</mj-preview>
        <mj-attributes>
          <mj-all font-family="Arial, Helvetica, sans-serif" />
          <mj-body background-color="#f4f7fb" width="600px" />
          <mj-section padding="0" />
          <mj-text color="#334155" font-size="16px" line-height="24px" padding="0" />
        </mj-attributes>
      </mj-head>
      <mj-body>
        <mj-section background-color="#0f172a" padding="24px 28px">
          <mj-column>
            <mj-text color="#ffffff" font-size="20px" font-weight="700" line-height="24px">
              Mesa de Ayuda TI
            </mj-text>
          </mj-column>
        </mj-section>

        <mj-section background-color="#ffffff" padding="32px 28px 24px">
          ${content}
        </mj-section>

        <mj-section background-color="#ffffff" padding="0 28px">
          <mj-column>
            <mj-divider border-color="#e2e8f0" border-width="1px" padding="0" />
          </mj-column>
        </mj-section>

        <mj-section background-color="#ffffff" padding="18px 28px 30px">
          <mj-column>
            <mj-text color="#64748b" font-size="12px" line-height="18px">
              Este correo fue enviado automaticamente por Mesa de Ayuda TI.
            </mj-text>
          </mj-column>
        </mj-section>
      </mj-body>
    </mjml>
  `;
}
