import { randomInt } from 'node:crypto';

import { getStripe } from '@/lib/stripe/client';

// Single-use percentage codes on a shared Stripe coupon: the newsletter welcome code and
// the after-class return code. Codes only work at course checkout: gift-voucher checkout
// doesn't accept promotion codes.

export type StripeMode = 'live' | 'test';

/**
 * Which Stripe this server talks to. A code exists in one mode only: one made while
 * developing (test key) is unknown to the live site's checkout, and the other way round.
 * Save it next to every code kept in Sanity, and issue a new code when it doesn't match.
 */
export const currentStripeMode = (): StripeMode => (process.env.STRIPE_SECRET_KEY?.startsWith('sk_live') ? 'live' : 'test');

/**
 * Whether a code saved in Sanity can be redeemed by this server's Stripe. With its mode saved,
 * that settles it; codes saved before the mode was, are looked up in Stripe instead.
 */
export async function isCodeInThisMode(code: string, savedMode: StripeMode | undefined): Promise<boolean> {
  if (savedMode) return savedMode === currentStripeMode();
  const found = await getStripe().promotionCodes.list({ code, limit: 1 });
  return found.data.length > 0;
}

// No 0/O or 1/I, so a code read off a phone can't be mistyped
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomSuffix = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export interface PercentCoupon {
  /** Stripe coupon ID; created on first use */
  id: string;
  name: string;
  percentOff: number;
  /** Goes into the coupon's and each code's metadata, to tell the offers apart in Stripe */
  purpose: string;
  /** Start of each code, e.g. 'WOK10' → WOK10-7KQ2MZ */
  prefix: string;
  validDays: number;
}

async function ensureCoupon(coupon: PercentCoupon) {
  const stripe = getStripe();
  try {
    await stripe.coupons.retrieve(coupon.id);
  } catch (err) {
    if ((err as { code?: string }).code !== 'resource_missing') throw err;
    await stripe.coupons.create({
      id: coupon.id,
      name: coupon.name,
      percent_off: coupon.percentOff,
      duration: 'once',
      metadata: { purpose: coupon.purpose },
    });
  }
}

/** Creates one single-use code for the coupon. `ref` goes into Stripe metadata instead of the email. */
export async function createSingleUseCode(coupon: PercentCoupon, ref: string): Promise<{ code: string; expiresAt: string }> {
  await ensureCoupon(coupon);
  const expires = new Date(Date.now() + coupon.validDays * 24 * 60 * 60 * 1000);

  // A clash with an existing code is very unlikely; try a couple of times anyway
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const promo = await getStripe().promotionCodes.create({
        promotion: { type: 'coupon', coupon: coupon.id },
        code: `${coupon.prefix}-${randomSuffix()}`,
        max_redemptions: 1,
        expires_at: Math.floor(expires.getTime() / 1000),
        metadata: { purpose: coupon.purpose, ref },
      });
      return { code: promo.code, expiresAt: expires.toISOString() };
    } catch (err) {
      if (attempt === 2 || (err as { code?: string }).code !== 'resource_already_exists') throw err;
    }
  }
  throw new Error('unreachable');
}
