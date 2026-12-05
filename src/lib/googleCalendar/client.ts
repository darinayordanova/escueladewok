import { createSign } from 'node:crypto';

/**
 * A small Google Calendar client for one calendar, signed in as a service account (no
 * library needed). Set up:
 *   GOOGLE_CALENDAR_ID              the calendar's ID (Google Calendar → Settings → Integrate calendar)
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL    the service account's email
 *   GOOGLE_SERVICE_ACCOUNT_KEY      its private key ("-----BEGIN PRIVATE KEY-----\n…"; \n may be written literally)
 * and share the calendar with the service account's email, with "Make changes to events".
 */

const API = 'https://www.googleapis.com/calendar/v3';

export const isCalendarConfigured = () =>
  Boolean(process.env.GOOGLE_CALENDAR_ID && process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_KEY);

let cached: { token: string; expires: number } | null = null;

async function accessToken() {
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;

  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL!;
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_KEY!.replace(/\\n/g, '\n');
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: email,
    scope: 'https://www.googleapis.com/auth/calendar.events',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(key, 'base64url');

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
  });
  const data = (await res.json()) as { access_token?: string; expires_in?: number; error_description?: string; error?: string };
  if (!res.ok || !data.access_token) throw new Error(`Google sign-in failed: ${data.error_description ?? data.error ?? res.status}`);
  cached = { token: data.access_token, expires: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return cached.token;
}

export class CalendarError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function calendarRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
  const calendar = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID!);
  const res = await fetch(`${API}/calendars/${calendar}${path}`, {
    method,
    headers: { authorization: `Bearer ${await accessToken()}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok) throw new CalendarError(`Google Calendar ${method} ${path.split('?')[0]}: ${data.error?.message ?? res.status}`, res.status);
  return data;
}
