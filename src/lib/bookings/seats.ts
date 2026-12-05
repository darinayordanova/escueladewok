/**
 * Each entry in a course session's `attendees` is one booking: `guests` says how many
 * people it is for. Seats are the sum of guests, never the number of entries.
 *
 * GROQ for the seats taken by the attendees matching `filter`. An entry saved before
 * `guests` existed counts as one person (each person used to be their own entry).
 */
export const seatsWhere = (filter: string) =>
  `coalesce(math::sum(attendees[${filter}]{ "n": coalesce(guests, 1) }.n), 0)`;

/** GROQ: confirmed seats in a course session */
export const CONFIRMED_SEATS = seatsWhere('status == "confirmed"');

/** People on a booking entry (older entries have no `guests`: one each) */
export const guestsOf = (a: { guests?: number | null }) => Math.max(1, a.guests ?? 1);
