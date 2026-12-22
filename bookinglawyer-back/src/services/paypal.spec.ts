import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createPayPalOrder, checkPayPalOrder } from './paypal.js';

const api = vi.fn();
const payment = {
  id: 'payment', provider: 'paypal-sandbox', providerReference: 'order',
  amount: '100.00', currency: 'EUR', membershipId: 'membership',
};
const amount = { value: '100.00', currency_code: 'EUR' };
const unit = { reference_id: 'membership', amount };
const order = { id: 'order', purchase_units: [unit] };
const reply = (data: unknown) => api.mockResolvedValueOnce(Response.json(data));

beforeEach(() => {
  vi.stubEnv('PAYPAL_CLIENT_ID', 'client');
  vi.stubEnv('PAYPAL_CLIENT_SECRET', 'secret');
  vi.stubEnv('PAYPAL_ENV', 'sandbox');
  vi.stubEnv('FRONTEND_URL', 'http://localhost:4200');
  vi.stubGlobal('fetch', api);
  reply({ access_token: 'token' });
});

afterEach(() => {
  api.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('creates a one-time order linked to the membership', async () => {
  const href = 'https://www.sandbox.paypal.com/checkoutnow?token=order';
  reply({ id: 'order', links: [{ rel: 'payer-action', href }] });
  expect(await createPayPalOrder('membership', '100.00')).toEqual({ id: 'order', checkoutLink: href });
  expect(JSON.parse(api.mock.calls[1][1].body)).toMatchObject({ intent: 'CAPTURE', purchase_units: [unit] });
});

it('rejects missing credentials without creating an order', async () => {
  vi.stubEnv('PAYPAL_CLIENT_SECRET', '');
  await expect(createPayPalOrder('membership', '100.00')).rejects.toThrow();
  expect(api).not.toHaveBeenCalled();
});

it('captures once with a stable request ID and verifies the capture', async () => {
  reply({ ...order, status: 'APPROVED' });
  reply({ id: 'order' });
  reply({ id: 'order', status: 'COMPLETED', purchase_units: [{
    ...unit, payments: { captures: [{ id: 'capture', status: 'COMPLETED', amount }] },
  }] });
  expect(await checkPayPalOrder(payment)).toBe('succeeded');
  expect(api.mock.calls[2][0]).toMatch(/orders\/order\/capture$/);
  expect(api.mock.calls[2][1].headers['PayPal-Request-Id']).toBe(payment.id);
});

it.each(['CREATED', 'COMPLETED', 'PAYER_ACTION_REQUIRED'])('requires a completed capture for %s', async status => {
  reply({ ...order, status });
  expect(await checkPayPalOrder(payment)).toBe('pending');
  expect(api).toHaveBeenCalledTimes(2);
});

it.each([{ reference_id: 'other' }, { amount: { ...amount, value: '1.00' } },
  { amount: { ...amount, currency_code: 'USD' } }])('rejects a mismatch before capture %j', async change => {
  reply({ ...order, status: 'APPROVED', purchase_units: [{ ...unit, ...change }] });
  await expect(checkPayPalOrder(payment)).rejects.toThrow();
  expect(api).toHaveBeenCalledTimes(2);
});

it.each([['CREATED', 'cancelled'], ['APPROVED', 'pending']])('handles cancellation for %s', async (status, expected) => {
  reply({ ...order, status });
  expect(await checkPayPalOrder(payment, true)).toBe(expected);
  expect(api).toHaveBeenCalledTimes(2);
});
