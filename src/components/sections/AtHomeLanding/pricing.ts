/**
 * The at-home class price, in euros. Used by the booking form's live price and by the API,
 * which works it out again for the team's email rather than trusting the browser's number.
 */

/** The minimum price, the same for one guest or BASE_GUESTS */
export const BASE_PRICE = 300;
/** How many guests the minimum price covers */
export const BASE_GUESTS = 2;
/** Each guest past BASE_GUESTS, with no cap: 3 guests is €350 */
export const EXTRA_GUEST_PRICE = 50;

export interface Estimate {
  base: number;
  extraGuests: number;
  extras: number;
  total: number;
}

export function estimate(guests: number): Estimate {
  const extraGuests = Math.max(0, guests - BASE_GUESTS);
  const extras = extraGuests * EXTRA_GUEST_PRICE;
  return { base: BASE_PRICE, extraGuests, extras, total: BASE_PRICE + extras };
}
