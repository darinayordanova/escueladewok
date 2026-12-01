import { sanityWriteClient } from '@/lib/sanity/writeClient';

/** On a day with a booked public class, the team event starts no later than this */
export const LATEST_START_WITH_CLASS = '14:30';
/** How far ahead the enquiry form offers dates */
export const MONTHS_AHEAD = 3;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const weekdayName = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });

/** Today in Madrid, as YYYY-MM-DD */
const madridToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());

/** The last day the form offers: today plus MONTHS_AHEAD months (YYYY-MM-DD) */
export function lastOfferedDate(today: string) {
  const day = new Date(`${today}T12:00:00Z`);
  day.setUTCMonth(day.getUTCMonth() + MONTHS_AHEAD);
  return day.toISOString().slice(0, 10);
}

/** Public classes with at least one confirmed booking between two dates: date → start times */
async function bookedClasses(from: string, to: string): Promise<Map<string, string[]>> {
  const rows = await sanityWriteClient.fetch<{ date: string; startTime: string }[]>(
    `*[_type == "courseSession" && date >= $from && date <= $to && count(attendees[status == "confirmed"]) > 0]{ date, startTime }`,
    { from, to },
  );
  const byDate = new Map<string, string[]>();
  for (const { date, startTime } of rows) byDate.set(date, [...(byDate.get(date) ?? []), startTime].sort());
  return byDate;
}

/** Days the team set in Sanity (Corporate Calendar), between two dates: closed, and limited availability */
async function teamDays(from: string, to: string): Promise<{ closed: Set<string>; blocked: Set<string> }> {
  // The published document only: a draft's id starts with "drafts."
  const doc = await sanityWriteClient.fetch<{ closedDates?: string[]; blockedDates?: string[] } | null>(
    `*[_id == "corporateCalendar"][0]{ closedDates, blockedDates }`,
  );
  const inRange = (dates?: string[]) => new Set((dates ?? []).filter((d) => ISO_DATE.test(d) && d >= from && d <= to));
  const closed = inRange(doc?.closedDates);
  // A closed day is only closed
  const blocked = new Set([...inRange(doc?.blockedDates)].filter((d) => !closed.has(d)));
  return { closed, blocked };
}

/**
 * The enquiry form's calendar: how far ahead it goes, the days we're closed (can't be picked) and the
 * days with limited availability (a booked public class, or marked by the team). The lists are
 * empty when Sanity is unreachable, so the form still works without the notes.
 */
export async function offeredDates(): Promise<{ last: string; closed: string[]; limited: string[] }> {
  const today = madridToday();
  const last = lastOfferedDate(today);
  try {
    const [booked, { closed, blocked }] = await Promise.all([bookedClasses(today, last), teamDays(today, last)]);
    return {
      last,
      closed: [...closed].sort(),
      limited: [...new Set([...booked.keys(), ...blocked])].filter((d) => !closed.has(d)).sort(),
    };
  } catch (err) {
    console.error('[corporate-enquiry] calendar dates failed', err);
    return { last, closed: [], limited: [] };
  }
}

function describe(date: string, classes: string[] | undefined, closed: boolean, blocked: boolean) {
  const day = `${date} (${weekdayName(date)})`;
  if (closed) return `${day}: closed (holiday). Say so kindly and suggest other days.`;
  if (classes?.length) {
    return `${day}: limited availability. A public class with bookings runs that day (at ${classes.join(', ')}), so the team event must start no later than ${LATEST_START_WITH_CLASS}.`;
  }
  if (blocked) {
    return `${day}: limited availability. Possible, but the team must confirm it works; say so and, if they are flexible, mention other days.`;
  }
  return `${day}: free, any time of day works. Still say the team confirms it with the quote.`;
}

/**
 * A short calendar note for Claude: whether each requested date works, and which coming days
 * have limited availability. Read-only; returns null when Sanity is unreachable, so the draft
 * goes on without it.
 */
export async function checkAvailability(requested: string[]): Promise<string | null> {
  const today = madridToday();
  const asked = [...new Set(requested.filter((d) => ISO_DATE.test(d)))].sort();
  const last = [lastOfferedDate(today), ...asked].sort().at(-1)!;

  let booked: Map<string, string[]>;
  let closed: Set<string>;
  let blocked: Set<string>;
  try {
    [booked, { closed, blocked }] = await Promise.all([bookedClasses(today, last), teamDays(today, last)]);
  } catch (err) {
    console.error('[corporate-enquiry] availability check failed', err);
    return null;
  }

  const lines = [`Today is ${today}.`];
  if (asked.length) {
    lines.push('Requested dates:');
    for (const date of asked) lines.push(`- ${date < today ? `${date}: already passed.` : describe(date, booked.get(date), closed.has(date), blocked.has(date))}`);
  } else {
    lines.push('No dates requested.');
  }
  // A booked class sets the 14:30 rule; days only the team marked are confirmed case by case
  const limited = [...booked.keys()].filter((d) => !closed.has(d)).sort();
  const marked = [...blocked].filter((d) => !booked.has(d)).sort();
  if (closed.size) lines.push(`Days until ${last} we are closed: ${[...closed].sort().join(', ')}.`);
  if (marked.length) lines.push(`Days until ${last} with limited availability (the team confirms whether they work): ${marked.join(', ')}.`);
  if (limited.length) {
    lines.push(`Days until ${last} with limited availability (team event must start by ${LATEST_START_WITH_CLASS}): ${limited.join(', ')}.`);
  }
  lines.push(closed.size || blocked.size || limited.length ? 'Every other day is free.' : `Every day until ${last} is free.`);
  return lines.join('\n');
}
