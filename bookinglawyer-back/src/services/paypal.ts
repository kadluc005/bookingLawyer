import { ServiceUnavailableException } from '@nestjs/common';

type Money = { currency_code: string; value: string };
type Order = {
  id: string;
  status: string;
  links?: { rel: string; href: string }[];
  purchase_units?: {
    reference_id: string;
    amount: Money;
    payments?: { captures?: { id: string; status: string; amount: Money }[] };
  }[];
};

function unavailable() {
  return new ServiceUnavailableException('PayPal est indisponible. Réessayez plus tard.');
}

export function paypalProvider() {
  const mode = process.env.PAYPAL_ENV || 'sandbox';
  if (mode === 'live') return 'paypal';
  if (mode === 'sandbox' && process.env.NODE_ENV !== 'production') return 'paypal-sandbox';
  throw unavailable();
}

async function client(provider: string) {
  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret || provider !== paypalProvider()) throw unavailable();
  const host = provider === 'paypal' ? 'paypal.com' : 'sandbox.paypal.com';
  const base = 'https://api-m.' + host;
  async function send<T>(path: string, options: RequestInit): Promise<T> {
    try {
      const response = await fetch(base + path, {
        ...options, signal: AbortSignal.timeout(10000), redirect: 'error',
      });
      if (!response.ok) throw unavailable();
      return await response.json() as T;
    } catch {
      throw unavailable();
    }
  }
  const token = await send<{ access_token: string }>('/v1/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!token?.access_token) throw unavailable();
  function order(path: string, requestId?: string, data?: object) {
    return send<Order>('/v2/checkout/orders' + path, {
      method: requestId ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + token.access_token,
        'Content-Type': 'application/json',
        ...(requestId ? { 'PayPal-Request-Id': requestId, Prefer: 'return=representation' } : {}),
      },
      body: JSON.stringify(data),
    });
  }
  return { order, host };
}

export async function createPayPalOrder(reference: string, value: string) {
  const { order, host } = await client(paypalProvider());
  if (!process.env.FRONTEND_URL) throw unavailable();
  const url = new URL('/cotisation', process.env.FRONTEND_URL).href;
  const result = await order('', reference, {
    intent: 'CAPTURE',
    purchase_units: [{
      reference_id: reference, description: 'Cotisation annuelle',
      amount: { currency_code: 'EUR', value },
    }],
    payment_source: { paypal: { experience_context: {
      shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW',
      return_url: url, cancel_url: url + '?paypal=cancel',
    } } },
  });
  const checkoutLink = result?.links?.find(link => ['payer-action', 'approve'].includes(link.rel))?.href;
  if (!result?.id || !checkoutLink?.startsWith('https://www.' + host + '/')) throw unavailable();
  return { id: result.id, checkoutLink };
}

export async function checkPayPalOrder(payment: {
  id: string; provider: string | null; providerReference: string | null;
  amount: string; currency: string; membershipId: string;
}, cancel = false): Promise<'pending' | 'succeeded' | 'cancelled'> {
  if (!payment.providerReference || !payment.provider) throw unavailable();
  const { order } = await client(payment.provider);
  const path = '/' + encodeURIComponent(payment.providerReference);
  const matches = (money?: Money) =>
    money?.currency_code === payment.currency && money.value === payment.amount;
  function verify(result: Order) {
    const unit = result?.purchase_units?.[0];
    if (result?.id !== payment.providerReference || result.purchase_units?.length !== 1 ||
        unit?.reference_id !== payment.membershipId || !matches(unit.amount)) throw unavailable();
    return unit;
  }
  let result = await order(path);
  let unit = verify(result);
  if (result.status === 'VOIDED') return 'cancelled';
  if (cancel) {
    if (['CREATED', 'PAYER_ACTION_REQUIRED', 'SAVED'].includes(result.status)) return 'cancelled';
    return 'pending';
  }
  if (result.status === 'APPROVED') {
    await order(path + '/capture', payment.id, {});
    result = await order(path);
    unit = verify(result);
  }
  const captures = unit.payments?.captures;
  if (result.status !== 'COMPLETED' || captures?.length !== 1) return 'pending';
  const capture = captures[0];
  if (!capture.id || !matches(capture.amount)) throw unavailable();
  if (capture.status === 'DECLINED' || capture.status === 'FAILED') return 'cancelled';
  return capture.status === 'COMPLETED' ? 'succeeded' : 'pending';
}
