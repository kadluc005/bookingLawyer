import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import { checkInvoice, createInvoice } from './coinpayments.js';

const api = vi.fn();
const invoice = {
  id: 'cp123', invoiceId: 'membership', amount: { total: '100.000' },
  currency: { symbol: 'EUR' }, status: 'completed',
};

beforeEach(() => {
  vi.stubEnv('COINPAYMENTS_CLIENT_ID', 'client');
  vi.stubEnv('COINPAYMENTS_CLIENT_SECRET', 'secret');
  vi.stubEnv('FRONTEND_URL', 'https://example.org');
  vi.stubGlobal('fetch', api);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  api.mockReset();
});

it('signs the exact invoice payload and returns the hosted checkout', async () => {
  const created = { id: 'cp123', checkoutLink: 'https://a-checkout.coinpayments.net/test' };
  api.mockResolvedValue(Response.json({ invoices: [created] }));
  expect(await createInvoice('membership', '100.00')).toEqual(created);
  const [url, { body, headers }] = api.mock.calls[0];
  expect(JSON.parse(body)).toMatchObject({
    successUrl: 'https://example.org/cotisation',
    cancelUrl: 'https://example.org/cotisation',
  });
  expect(JSON.parse(body)).toMatchObject({ currency: 'EUR', amount: { total: '100.00' }, invoiceId: 'membership' });
  const message = '\uFEFFPOST' + url + 'client' + headers['X-CoinPayments-Timestamp'] + body;
  expect(headers['X-CoinPayments-Signature']).toBe(createHmac('sha256', 'secret').update(message).digest('base64'));
});

it.each(['http://localhost:4200', 'http://127.0.0.1:4200', 'http://[::1]:4200'])(
  'omits unsupported redirects for %s', async (origin) => {
    vi.stubEnv('FRONTEND_URL', origin);
    api.mockResolvedValue(Response.json({
      invoices: [{ id: 'cp123', checkoutLink: 'https://a-checkout.coinpayments.net/test' }],
    }));
    await createInvoice('membership', '100.00');
    const payload = JSON.parse(api.mock.calls[0][1].body);
    expect(payload).not.toHaveProperty('successUrl');
    expect(payload).not.toHaveProperty('cancelUrl');
  },
);

it.each([
  ['paid', 'pending'], ['pending', 'pending'], ['completed', 'succeeded'],
  ['timedOut', 'cancelled'], ['cancelled', 'cancelled'], ['unknown', 'pending'],
])('maps %s to %s', async (status, expected) => {
  api.mockResolvedValue(Response.json({ ...invoice, status }));
  expect(await checkInvoice('cp123', 'membership', '100.00')).toBe(expected);
});

it.each([{ id: 'other' }, { invoiceId: 'other' }, { amount: { total: '99' } }, { currency: { symbol: 'USD' } }])(
  'rejects mismatched invoice %j', async (change) => {
    api.mockResolvedValue(Response.json({ ...invoice, ...change }));
    await expect(checkInvoice('cp123', 'membership', '100.00')).rejects.toThrow();
  },
);

it('does not send unsigned requests', async () => {
  vi.stubEnv('COINPAYMENTS_CLIENT_SECRET', '');
  await expect(createInvoice('membership', '100.00')).rejects.toThrow();
  expect(api).not.toHaveBeenCalled();
});
