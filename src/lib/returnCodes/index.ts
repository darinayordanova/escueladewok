import { createHash } from 'node:crypto';

import { sendReturnCodeEmail } from '@/lib/email/returnCode';
import { privateId } from '@/lib/sanity/privateId';
import { sanityWriteClient } from '@/lib/sanity/writeClient';
import { createSingleUseCode, currentStripeMode, isCodeInThisMode, type PercentCoupon, type StripeMode } from '@/lib/stripe/promoCodes';
import { isValidEmail, normalizeEmail } from '@/lib/subscribers/email';
import type { Locale } from '@/types';

// The after-class offer: guests scan a QR code at the end of the class (the /thank-you page),
// leave their email and get 10% off their next booking by email. Anyone can claim it, once
// per address; asking again re-sends the same code. The code is never shown on the page,
// so it only reaches someone who can read that inbox.

export const RETURN_COUPON: PercentCoupon = {
  id: 'return-guest-10',
  name: 'Return guest 10% (after-class QR)',
  percentOff: 10,
  purpose: 'return-guest',
  prefix: 'BACK10',
  validDays: 90,
};

/** Bump when the terms checkbox wording (returnCode.terms in messages/*.json) changes. */
export const RETURN_TERMS_VERSION = '2026-12-04';

/** New codes per network per day. A whole class can share the studio's Wi-Fi: keep it above a full class. */
const NEW_CODES_PER_NETWORK_PER_DAY = 30;
/** Don't re-send the email to the same address within this window. */
const RESEND_COOLDOWN_MS = 2 * 60 * 1000;

interface ReturnCodeDoc {
  email: string;
  code: string;
  expiresAt: string;
  emailedAt?: string;
  /** Which Stripe the code lives in (see currentStripeMode) */
  stripeMode?: StripeMode;
}

const hash = (value: string) => createHash('sha256').update(value).digest('hex').slice(0, 32);
const returnCodeId = (email: string) => privateId('returnCode', hash(email));
/** The network is only kept as a salted hash, to count claims: never the address itself. */
const networkHash = (ip: string) => hash(`${process.env.SANITY_WRITE_TOKEN ?? ''}:${ip}`);

export type ClaimResult = 'sent' | 'resent' | 'throttled' | 'invalid' | 'limited';

export async function claimReturnCode({
  email: rawEmail,
  locale,
  ip,
  termsText,
  newsletter,
}: {
  email: string;
  locale: Locale;
  ip: string;
  /** The terms checkbox text the person ticked, kept as proof */
  termsText: string;
  newsletter: boolean;
}): Promise<ClaimResult> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) return 'invalid';

  const _id = returnCodeId(email);
  const stripeMode = currentStripeMode();
  const found = await sanityWriteClient.getDocument<ReturnCodeDoc>(_id);
  // A code made in the other Stripe mode can't be redeemed here: issue a new one in its place
  const existing = found && (await isCodeInThisMode(found.code, found.stripeMode)) ? found : null;

  // Already has one: send the same code again (unless just sent)
  if (existing) {
    if (existing.emailedAt && Date.now() - new Date(existing.emailedAt).getTime() < RESEND_COOLDOWN_MS) return 'throttled';
    await sendReturnCodeEmail({ to: email, locale, code: existing.code, expiresAt: existing.expiresAt });
    await sanityWriteClient.patch(_id).set({ emailedAt: new Date().toISOString() }).commit();
    return 'resent';
  }

  const network = networkHash(ip);
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const recent = await sanityWriteClient.fetch<number>(
    'count(*[_type == "returnCode" && networkHash == $network && _createdAt > $since])',
    { network, since },
  );
  if (recent >= NEW_CODES_PER_NETWORK_PER_DAY) return 'limited';

  const issued = await createSingleUseCode(RETURN_COUPON, _id);
  const now = new Date().toISOString();
  // createOrReplace: replaces a record holding a code from the other Stripe mode
  await sanityWriteClient.createOrReplace({
    _id,
    _type: 'returnCode',
    email,
    locale,
    code: issued.code,
    expiresAt: issued.expiresAt,
    stripeMode,
    termsVersion: RETURN_TERMS_VERSION,
    termsText,
    termsAcceptedAt: now,
    newsletterOptIn: newsletter,
    networkHash: network,
  });
  await sendReturnCodeEmail({ to: email, locale, ...issued });
  await sanityWriteClient.patch(_id).set({ emailedAt: new Date().toISOString() }).commit();
  return 'sent';
}
