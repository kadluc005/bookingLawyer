import { ServiceUnavailableException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';

const endpoint = 'https://a-api.coinpayments.net/api/v2/merchant/invoices';

function unavailable() {
  return new ServiceUnavailableException('Paiement CoinPayments indisponible. Réessayez plus tard.');
}

async function request<T>(path: string, data?: object): Promise<T> {
  const client = process.env.COINPAYMENTS_CLIENT_ID;
  const secret = process.env.COINPAYMENTS_CLIENT_SECRET;
  if (!client || !secret) throw unavailable();
  const timestamp = new Date().toISOString().slice(0, 19);
  const url = endpoint + path;
  const method = data ? 'POST' : 'GET';
  const body = JSON.stringify(data);
  const signature = createHmac('sha256', secret)
    .update('\uFEFF' + method + url + client + timestamp + (body ?? ''))
    .digest('base64');
  try {
    const response = await fetch(url, {
      method, body, redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: {
        'Content-Type': 'application/json',
        'X-CoinPayments-Client': client,
        'X-CoinPayments-Timestamp': timestamp,
        'X-CoinPayments-Signature': signature,
      },
    });
    if (!response.ok) throw unavailable();
    return await response.json() as T;
  } catch {
    throw unavailable();
  }
}

export async function createInvoice(invoiceId: string, total: string) {
  const origin = process.env.FRONTEND_URL;
  if (!origin) throw unavailable();
  const target = new URL('/cotisation', origin);
  // CoinPayments requires a domain name for both optional redirects.
  const host = target.hostname;
  const returnUrl = host.includes('.') && !host.endsWith('.localhost') && !isIP(host)
    ? target.href : undefined;
  const result = await request<{ invoices: { id: string; checkoutLink: string }[] }>('', {
    invoiceId, currency: 'EUR', isEmailDelivery: false,
    items: [{ name: 'Cotisation annuelle', quantity: { value: 1, type: 'quantity' }, amount: total }],
    amount: { total, breakdown: { subtotal: total } },
    successUrl: returnUrl, cancelUrl: returnUrl,
  });
  const invoice = result?.invoices?.[0];
  if (!invoice?.id || !/^https:\/\/([a-z0-9-]+\.)*coinpayments\.net\//i.test(invoice.checkoutLink)) {
    throw unavailable();
  }
  return invoice;
}

export async function checkInvoice(id: string, invoiceId: string, total: string) {
  const result = await request<{
    id: string; invoiceId: string; status: string;
    currency: { symbol: string }; amount: { total: string };
  }>('/' + encodeURIComponent(id));
  if (result?.id !== id || result.invoiceId !== invoiceId ||
      result.currency?.symbol !== 'EUR' || !/^\d+(\.\d+)?$/.test(result.amount?.total) ||
      result.amount.total.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') !==
        total.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')) throw unavailable();
  if (result.status === 'completed') return 'succeeded';
  if (['cancelled', 'timedOut', 'deleted'].includes(result.status)) return 'cancelled';
  return 'pending';
}
