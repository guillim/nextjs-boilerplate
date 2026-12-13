import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { SequenzyWrapper } from './sequenzy';

describe('SequenzyWrapper', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('sends transactional email payload to Sequenzy API', async () => {
    let url = '';
    let init: RequestInit | undefined;

    globalThis.fetch = (async (input: string | URL | Request, opts?: RequestInit) => {
      url = String(input);
      init = opts;
      return new Response(JSON.stringify({ success: true, emailSendId: 'send_99' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const client = new SequenzyWrapper('seq_live_test', 'App <noreply@example.com>');
    const res = await client.sendEmail({
      to: 'user@example.com',
      subject: 'Welcome',
      html: '<p>Hello</p>',
    });

    assert.equal(url, 'https://api.sequenzy.com/api/v1/transactional/send');
    assert.equal(res.emailSendId, 'send_99');
    assert.equal((init?.headers as Record<string, string> | undefined)?.Authorization, 'Bearer seq_live_test');
    assert.deepEqual(JSON.parse(String(init?.body)), {
      from: 'App <noreply@example.com>',
      to: 'user@example.com',
      subject: 'Welcome',
      body: '<p>Hello</p>',
    });
  });

  it('throws on API error without leaking key', async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    const client = new SequenzyWrapper('seq_live_secret_value', 'noreply@example.com');
    await assert.rejects(
      () => client.sendEmail({ to: 'user@example.com', subject: 'Hi', text: 'A < B' }),
      (err: Error) => {
        assert.match(err.message, /401/);
        assert.match(err.message, /Unauthorized/);
        assert.ok(!err.message.includes('seq_live_secret_value'));
        return true;
      },
    );
  });
});
