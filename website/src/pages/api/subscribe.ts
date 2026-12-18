import type { APIRoute } from 'astro';

export const prerender = false;

// HubSpot form that receives newsletter signups (same form the Marblism site used).
const PORTAL_ID = import.meta.env.HUBSPOT_PORTAL_ID || '50518697';
const FORM_ID = import.meta.env.HUBSPOT_FORM_ID || '73233132-8143-4273-ba29-211fdb2c508f';
const TURNSTILE_SECRET = import.meta.env.TURNSTILE_SECRET_KEY;

const MIN_FILL_MS = 2500; // humans take longer than this to fill the form
const RATE_LIMIT = 5; // signups per IP per window (best effort: per server instance)
const RATE_WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
const clean = (value: unknown, max = 100) => String(value ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > RATE_LIMIT;
}

async function turnstileOk(token: string, ip: string): Promise<boolean> {
  if (!TURNSTILE_SECRET) return true;
  if (!token) return false;
  const body = new URLSearchParams({ secret: TURNSTILE_SECRET, response: token, remoteip: ip });
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(6000) }).catch(() => null);
  const data = res?.ok ? await res.json().catch(() => null) : null;
  return Boolean(data?.success);
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  let data: Record<string, unknown>;
  try {
    data = await request.json();
  } catch {
    return json(400, { ok: false, message: 'Please fill in the form and try again.' });
  }
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || clientAddress || 'unknown';

  // Honeypot: a hidden field people never see. Bots that fill it get a quiet "success".
  if (clean(data.website)) return json(200, { ok: true, message: 'You’re subscribed to NOVA updates.' });
  const startedAt = Number(data.startedAt);
  if (!Number.isFinite(startedAt) || Date.now() - startedAt < MIN_FILL_MS) {
    return json(400, { ok: false, message: 'That was quick! Please wait a moment and press Subscribe again.' });
  }
  if (rateLimited(ip)) return json(429, { ok: false, message: 'Too many signups from this connection. Please try again later.' });

  const email = clean(data.email, 254);
  if (!EMAIL.test(email)) return json(400, { ok: false, message: 'Please enter a valid email address.' });
  if (!(await turnstileOk(clean(data.turnstileToken, 2048), ip))) {
    return json(400, { ok: false, message: 'Please complete the verification and try again.' });
  }

  const fields = [
    { name: 'email', value: email },
    { name: 'firstname', value: clean(data.firstname) },
    { name: 'lastname', value: clean(data.lastname) },
  ].filter((field) => field.value);
  const hutk = clean(data.hutk, 200);
  const pageUri = clean(data.pageUri, 500);
  const context = {
    ...(hutk ? { hutk } : {}),
    ...(pageUri.startsWith('https://') ? { pageUri } : {}),
    pageName: clean(data.pageName, 200) || 'Subscribe',
    ...(ip !== 'unknown' ? { ipAddress: ip } : {}),
  };

  try {
    const res = await fetch(`https://api.hsforms.com/submissions/v3/integration/submit/${PORTAL_ID}/${FORM_ID}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ fields, context }),
      signal: AbortSignal.timeout(8000),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok || result.status === 'error') {
      console.warn('HubSpot rejected a signup:', res.status, result?.errors?.[0]?.errorType ?? result?.message);
      return json(502, { ok: false, message: 'We couldn’t complete your signup. Please check your email address and try again.' });
    }
    const message = String(result.inlineMessage ?? '').replace(/<[^>]*>/g, '').trim();
    return json(200, { ok: true, message: message || 'You’re subscribed to NOVA updates.' });
  } catch (error) {
    console.warn('HubSpot unreachable:', error instanceof Error ? error.message : error);
    return json(503, { ok: false, message: 'We couldn’t connect just now. Please try again shortly.' });
  }
};
