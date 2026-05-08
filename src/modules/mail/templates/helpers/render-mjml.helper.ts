import mjml2html from 'mjml';

export class MjmlRenderingError extends Error {
  constructor(message = 'Email template rendering failed') {
    super(message);
    this.name = 'MjmlRenderingError';
  }
}

export async function renderMjml(mjml: string): Promise<string> {
  try {
    const result = await mjml2html(mjml, {
      validationLevel: 'strict',
    });

    if (result.errors.length > 0) {
      throw new MjmlRenderingError(formatMjmlErrors(result.errors));
    }

    return result.html;
  } catch (error: unknown) {
    if (error instanceof MjmlRenderingError) {
      throw error;
    }

    throw new MjmlRenderingError(
      error instanceof Error
        ? `Email template rendering failed: ${error.message}`
        : 'Email template rendering failed',
    );
  }
}

type MjmlRenderResult = Awaited<ReturnType<typeof mjml2html>>;
type MjmlRenderError = MjmlRenderResult['errors'][number];

function formatMjmlErrors(errors: MjmlRenderError[]): string {
  return errors
    .map((error) => error.formattedMessage || error.message)
    .join('; ');
}
