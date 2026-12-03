import { sanityWriteClient } from '@/lib/sanity/writeClient';
import { createSingleUseCode, type PercentCoupon } from '@/lib/stripe/promoCodes';

// The newsletter sign-up incentive: 10% off the first class booking.
// One shared Stripe coupon; each new subscriber gets their own single-use code for it.

const WELCOME_COUPON: PercentCoupon = {
  id: 'newsletter-welcome-10',
  name: 'Newsletter welcome 10%',
  percentOff: 10,
  purpose: 'newsletter-welcome',
  prefix: 'WOK10',
  validDays: 60,
};

/**
 * Anyone who has already booked a class, bought a voucher or claimed the after-class
 * return code: the welcome code is for a first purchase, and one 10% per person.
 */
export async function isExistingCustomer(email: string) {
  return sanityWriteClient.fetch<boolean>(
    `count(*[_type == "courseSession" && count(attendees[status == "confirmed" && lower(customerEmail) == $email]) > 0]) > 0
      || count(*[_type == "giftVoucher" && lower(buyerEmail) == $email]) > 0
      || count(*[_type == "returnCode" && email == $email]) > 0`,
    { email },
  );
}

/** Creates a single-use welcome code. `ref` goes into Stripe metadata instead of the email. */
export const createWelcomeCode = (ref: string) => createSingleUseCode(WELCOME_COUPON, ref);
