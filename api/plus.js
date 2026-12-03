// Handhold Plus: a monthly subscription with a 14-day free trial, no card needed to start.
// There are no accounts. After checkout the app keeps a signed pass (customer + subscription id)
// in the phone's storage and asks this function whether that subscription is still trialing or active.
//
//   GET  /api/plus                         -> { ready }
//   POST /api/plus { action: 'checkout' }   -> { url }   Stripe Checkout for the trial
//   POST /api/plus { action: 'verify', session }      -> { pass, status, until }
//   POST /api/plus { action: 'status', pass }          -> { status, until }
//   POST /api/plus { action: 'portal', pass }          -> { url }   Stripe customer portal: cancel, card, receipts
//   POST /api/plus { action: 'restore', email }        -> { pass, status, until }   new phone
//
// Environment (Vercel project settings): STRIPE_SECRET_KEY, PLUS_SECRET (any long random string), SITE_URL.
// In Stripe: turn on the customer portal (Settings, Billing, Customer portal).
import { createHmac, timingSafeEqual } from 'node:crypto';

const PRICE_CENTS = 399;  // $3.99 a month
const TRIAL_DAYS = 14;
const LIVE = new Set(['trialing', 'active']);

const env = (k) => (process.env[k] || '').trim();
const ready = () => Boolean(env('STRIPE_SECRET_KEY') && env('PLUS_SECRET'));
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function stripe(path, form) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: form ? 'POST' : 'GET',
    body: form ? new URLSearchParams(form) : undefined,
    headers: { authorization: `Bearer ${env('STRIPE_SECRET_KEY')}` },
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || `Stripe ${r.status}`);
  return j;
}

const sign = (data) => {
  const body = Buffer.from(JSON.stringify(data)).toString('base64url');
  return `${body}.${createHmac('sha256', env('PLUS_SECRET')).update(body).digest('base64url')}`;
};
const unsign = (pass) => {
  const [body, mac] = String(pass || '').split('.');
  if (!body || !mac) return null;
  const want = createHmac('sha256', env('PLUS_SECRET')).update(body).digest();
  const got = Buffer.from(mac, 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
};
const view = (sub) => ({ status: sub.status, until: (sub.status === 'trialing' ? sub.trial_end : sub.current_period_end) || null, cancelAt: sub.cancel_at || null });

export function GET() {
  return json({ ready: ready(), price: PRICE_CENTS, trialDays: TRIAL_DAYS });
}

export async function POST(request) {
  if (!ready()) return json({ error: 'Plus is not switched on yet' }, 503);
  let b = {};
  try { b = await request.json(); } catch {}
  const site = env('SITE_URL') || new URL(request.url).origin;
  try {
    if (b.action === 'checkout') {
      const s = await stripe('checkout/sessions', {
        mode: 'subscription',
        success_url: `${site}/app.html?plus={CHECKOUT_SESSION_ID}#plus`,
        cancel_url: `${site}/app.html#plus`,
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][unit_amount]': String(PRICE_CENTS),
        'line_items[0][price_data][recurring][interval]': 'month',
        'line_items[0][price_data][product_data][name]': 'Handhold Plus',
        'subscription_data[trial_period_days]': String(TRIAL_DAYS),
        'subscription_data[trial_settings][end_behavior][missing_payment_method]': 'cancel',
        payment_method_collection: 'if_required',
        allow_promotion_codes: 'true',
      });
      return json({ url: s.url });
    }
    if (b.action === 'verify') {
      const s = await stripe(`checkout/sessions/${encodeURIComponent(String(b.session || ''))}?expand[]=subscription`);
      if (!s.subscription) return json({ error: 'No subscription on that checkout' }, 404);
      return json({ pass: sign({ c: s.customer, s: s.subscription.id }), ...view(s.subscription) });
    }
    if (b.action === 'status' || b.action === 'portal') {
      const p = unsign(b.pass);
      if (!p) return json({ error: 'Pass not recognised' }, 401);
      if (b.action === 'portal') {
        const s = await stripe('billing_portal/sessions', { customer: p.c, return_url: `${site}/app.html#plus` });
        return json({ url: s.url });
      }
      return json(view(await stripe(`subscriptions/${p.s}`)));
    }
    if (b.action === 'restore') {
      // shortcut: restore trusts the email typed in. Fine for unlocking features (no data lives on the server);
      // swap for an emailed code if Plus ever holds anything private.
      const email = String(b.email || '').trim().toLowerCase().slice(0, 200);
      if (!email.includes('@')) return json({ error: 'Enter the email you used at checkout' }, 400);
      const cs = await stripe(`customers/search?query=${encodeURIComponent(`email:'${email.replace(/'/g, '')}'`)}`);
      for (const c of cs.data) {
        const subs = await stripe(`subscriptions?customer=${c.id}&status=all&limit=5`);
        const live = subs.data.find((x) => LIVE.has(x.status));
        if (live) return json({ pass: sign({ c: c.id, s: live.id }), ...view(live) });
      }
      return json({ error: 'No active Plus found for that email' }, 404);
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    return json({ error: err.message }, 502);
  }
}
