import { NextResponse } from 'next/server';
import { getTranslations } from 'next-intl/server';

import { routing } from '@/i18n/routing';
import { claimReturnCode } from '@/lib/returnCodes';
import { requestSubscription } from '@/lib/subscribers';
import type { Locale } from '@/types';

/** The after-class form on /thank-you: email the 10% return code, and start the newsletter opt-in if ticked. */
export async function POST(request: Request) {
  let body: { email?: unknown; terms?: unknown; newsletter?: unknown; locale?: unknown; website?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  // Honeypot: a hidden field people never see. Bots fill it; pretend it worked.
  if (typeof body.website === 'string' && body.website.length > 0) {
    return NextResponse.json({ success: true });
  }

  if (body.terms !== true) {
    return NextResponse.json({ error: 'Terms must be accepted' }, { status: 400 });
  }
  if (typeof body.email !== 'string') {
    return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
  }

  const locale: Locale = routing.locales.includes(body.locale as Locale) ? (body.locale as Locale) : routing.defaultLocale;
  const newsletter = body.newsletter === true;
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';

  try {
    const t = await getTranslations({ locale, namespace: 'returnCode' });
    const result = await claimReturnCode({
      email: body.email,
      locale,
      ip,
      // The words beside the box, without the link markup
      termsText: t.markup('terms', { link: (chunks) => chunks }),
      newsletter,
    });
    if (result === 'invalid') return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
    if (result === 'limited') return NextResponse.json({ error: 'Too many requests' }, { status: 429 });

    // Newsletter is separate from the code: its own double opt-in email, and a failure here doesn't undo the code
    if (newsletter) {
      await requestSubscription({ email: body.email, locale, source: 'after-class', skipIfConfirmed: true }).catch((err) =>
        console.error('[/api/return-code] newsletter opt-in failed:', err instanceof Error ? err.message : err),
      );
    }

    // New, re-sent and "just sent" all look the same, so the form never reveals who already has a code
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[/api/return-code]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Failed to send code' }, { status: 500 });
  }
}
