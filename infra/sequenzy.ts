const SEQUENZY_SEND_URL = 'https://api.sequenzy.com/api/v1/transactional/send';

export interface SequenzyEmailParams {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  from?: string;
  replyTo?: string;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class SequenzyWrapper {
  private readonly apiKey: string;
  private readonly defaultFrom: string;

  constructor(
    apiKey = process.env.SEQUENZY_API_KEY || '',
    defaultFrom = process.env.SEQUENZY_FROM || 'Paul <contact@acme.com>',
  ) {
    this.apiKey = apiKey;
    this.defaultFrom = defaultFrom;
  }

  public isAvailable(): boolean {
    return this.apiKey.trim().length > 0;
  }

  public async sendEmail(params: SequenzyEmailParams): Promise<{ emailSendId?: string }> {
    if (!this.isAvailable()) {
      throw new Error('Sequenzy not available: SEQUENZY_API_KEY is not configured');
    }

    const body = params.html || (params.text ? `<pre>${escapeHtml(params.text)}</pre>` : '');

    const response = await fetch(SEQUENZY_SEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: params.from || this.defaultFrom,
        to: params.to,
        subject: params.subject,
        body,
        ...(params.replyTo ? { replyTo: params.replyTo } : {}),
      }),
    });

    const data = (await response.json().catch(() => null)) as {
      success?: boolean;
      emailSendId?: string;
      error?: string;
    } | null;

    if (!response.ok || data?.success === false) {
      const detail = data?.error || response.statusText || 'Unknown error';
      throw new Error(`Sequenzy email send failed (${response.status}): ${detail}`);
    }

    return { emailSendId: data?.emailSendId };
  }
}

const globalForSequenzy = globalThis as unknown as { sequenzy?: SequenzyWrapper };

export const sequenzyClientGlobal = globalForSequenzy.sequenzy || new SequenzyWrapper();

if (process.env.NODE_ENV !== 'production') globalForSequenzy.sequenzy = sequenzyClientGlobal;
