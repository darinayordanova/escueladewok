import { createHash } from 'node:crypto';

import { guestsOf } from '@/lib/bookings/seats';
import { addMinutesToTime, toMadridISOString } from '@/lib/courses/timeslots';
import { escapeHtml, STUDIO_LINE } from '@/lib/email/layout';
import { sanityWriteClient } from '@/lib/sanity/writeClient';
import { SITE_URL } from '@/lib/seo';

import { CalendarError, calendarRequest, isCalendarConfigured } from './client';

/**
 * One-way sync of the classes into the bookings Google Calendar: every scheduled class (from
 * the courses' dates) plus any class someone booked, one event each, in its course's colour,
 * titled with the number of people, with the guest list in the description.
 *
 * It builds the calendar as it should be, compares it with what is there and changes only the
 * differences, so it can run as often as needed: after a payment, after a change in the Studio,
 * and daily. Only events it made itself are touched (marked with a private `woklab` property).
 * Classes from the last week are kept up to date too; older ones are left as they are.
 */

const KEEP_PAST_DAYS = 7;
// Google's event colours (colorId), for courses without a "Calendar colour"
const DEFAULT_COLORS = ['11', '9', '10', '6', '3', '7', '4', '5', '2', '1'];

interface CourseRow {
  _id: string;
  title?: string;
  slug?: string;
  duration?: number;
  maxParticipants?: number;
  calendarColor?: string;
  timeSlots?: { startTime: string; dates?: string[] }[];
}

interface SessionRow {
  _id: string;
  courseSlug?: string;
  courseTitle?: string;
  courseEn?: string;
  date: string;
  startTime: string;
  endTime?: string;
  bookings: {
    customerName?: string;
    guests?: number;
    customerPhone?: string;
    customerEmail?: string;
    dietaryRestrictions?: string;
  }[];
}

interface CalendarEvent {
  id: string;
  summary: string;
  description: string;
  location: string;
  colorId: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  status: 'confirmed';
  extendedProperties: { private: { woklab: 'class'; hash: string } };
}

interface ExistingEvent {
  id: string;
  start?: { dateTime?: string };
  extendedProperties?: { private?: { hash?: string } };
}

const madridDate = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
const sha1 = (text: string) => createHash('sha1').update(text).digest('hex');
// Google event IDs: letters a–v and digits. Hex fits.
const eventId = (slug: string, date: string, startTime: string) => sha1(`woklab|${slug}|${date}|${startTime}`);
const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;

function colourFor(course: CourseRow | undefined, slug: string) {
  if (course?.calendarColor) return course.calendarColor;
  return DEFAULT_COLORS[parseInt(sha1(slug).slice(0, 8), 16) % DEFAULT_COLORS.length];
}

function buildEvent(args: {
  slug: string;
  date: string;
  startTime: string;
  endTime: string;
  course?: CourseRow;
  session?: SessionRow;
}): CalendarEvent {
  const { slug, date, startTime, endTime, course, session } = args;
  const title = course?.title || session?.courseEn || session?.courseTitle || slug;
  const bookings = session?.bookings ?? [];
  const taken = bookings.reduce((sum, b) => sum + guestsOf(b), 0);
  const max = course?.maxParticipants;
  const full = max !== undefined && taken >= max;

  const summary = `${title} · ${taken ? people(taken) : 'no bookings yet'}${full ? ' · FULL' : ''}`;

  const lines: string[] = [];
  lines.push(
    `<b>${taken}${max ? ` / ${max}` : ''} people</b> · ${bookings.length} ${bookings.length === 1 ? 'booking' : 'bookings'}`,
  );
  for (const b of bookings) {
    const details = [
      b.customerPhone && `📞 ${escapeHtml(b.customerPhone)}`,
      b.customerEmail && `✉️ ${escapeHtml(b.customerEmail)}`,
    ].filter(Boolean);
    lines.push(
      '',
      `<b>${escapeHtml(b.customerName || 'Unknown')}</b> · ${people(guestsOf(b))}`,
      ...(details.length ? [details.join(' · ')] : []),
      ...(b.dietaryRestrictions?.trim() ? [`⚠️ Allergies / diet: ${escapeHtml(b.dietaryRestrictions.trim())}`] : []),
    );
  }
  const studio = session
    ? `${SITE_URL}/studio/structure/courseSession;${session._id}`
    : course
      ? `${SITE_URL}/studio/structure/course;${course._id}`
      : undefined;
  if (studio) lines.push('', `<a href="${studio}">Open in the Studio</a>`);

  const content = {
    summary,
    description: lines.join('<br>'),
    location: `Wok Lab, ${STUDIO_LINE}`,
    colorId: colourFor(course, slug),
    start: { dateTime: `${date}T${startTime}:00`, timeZone: 'Europe/Madrid' },
    end: { dateTime: `${date}T${endTime}:00`, timeZone: 'Europe/Madrid' },
  };
  return {
    id: eventId(slug, date, startTime),
    ...content,
    status: 'confirmed',
    extendedProperties: { private: { woklab: 'class', hash: sha1(JSON.stringify(content)) } },
  };
}

async function existingEvents(from: string) {
  const events: ExistingEvent[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      privateExtendedProperty: 'woklab=class',
      timeMin: new Date(toMadridISOString(from, '00:00')).toISOString(),
      singleEvents: 'true',
      maxResults: '2500',
      fields: 'items(id,start,extendedProperties),nextPageToken',
      ...(pageToken ? { pageToken } : {}),
    });
    const page = await calendarRequest<{ items?: ExistingEvent[]; nextPageToken?: string }>('GET', `/events?${params}`);
    events.push(...(page.items ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return events;
}

/** The calendar as it should be, from `from` ("YYYY-MM-DD") on: no Google calls */
export async function planCalendar(from: string) {
  const [courses, sessions] = await Promise.all([
    sanityWriteClient.fetch<CourseRow[]>(
      `*[_type == "course" && !(_id in path("drafts.**"))] {
        _id, "title": title.en, "slug": slug.current, duration, maxParticipants, calendarColor,
        "timeSlots": timeSlots[] { startTime, dates }
      }`,
    ),
    sanityWriteClient.fetch<SessionRow[]>(
      `*[_type == "courseSession" && !(_id in path("drafts.**")) && date >= $from] {
        _id, courseSlug, courseTitle, "courseEn": course->title.en, date, startTime, endTime,
        "bookings": attendees[status == "confirmed"] { customerName, guests, customerPhone, customerEmail, dietaryRestrictions }
      }`,
      { from },
    ),
  ]);

  // The calendar as it should be: every scheduled date, and every class with a session
  const bySlug = new Map(courses.filter((c) => c.slug).map((c) => [c.slug!, c]));
  const sessionByKey = new Map(sessions.map((s) => [`${s.courseSlug}|${s.date}|${s.startTime}`, s]));
  const wanted = new Map<string, CalendarEvent>();

  for (const course of courses) {
    if (!course.slug) continue;
    for (const slot of course.timeSlots ?? []) {
      for (const date of slot.dates ?? []) {
        if (date < from) continue;
        const key = `${course.slug}|${date}|${slot.startTime}`;
        const ev = buildEvent({
          slug: course.slug,
          date,
          startTime: slot.startTime,
          endTime: addMinutesToTime(slot.startTime, course.duration ?? 180),
          course,
          session: sessionByKey.get(key),
        });
        wanted.set(ev.id, ev);
      }
    }
  }
  // Booked classes whose date is no longer in the course's schedule still happen
  for (const s of sessions) {
    if (!s.courseSlug || !s.bookings.length) continue;
    const course = bySlug.get(s.courseSlug);
    const ev = buildEvent({
      slug: s.courseSlug,
      date: s.date,
      startTime: s.startTime,
      endTime: s.endTime || addMinutesToTime(s.startTime, course?.duration ?? 180),
      course,
      session: s,
    });
    if (!wanted.has(ev.id)) wanted.set(ev.id, ev);
  }
  return wanted;
}

export async function syncCalendar() {
  if (!isCalendarConfigured()) return { skipped: true as const };

  const now = Date.now();
  const from = madridDate(now - KEEP_PAST_DAYS * 24 * 60 * 60 * 1000);
  const today = madridDate(now);
  const [wanted, existing] = await Promise.all([planCalendar(from), existingEvents(from)]);

  let created = 0;
  let updated = 0;
  let deleted = 0;
  let failed = 0;
  const have = new Map(existing.map((e) => [e.id, e]));

  for (const ev of wanted.values()) {
    const current = have.get(ev.id);
    try {
      if (current) {
        if (current.extendedProperties?.private?.hash === ev.extendedProperties.private.hash) continue;
        await calendarRequest('PUT', `/events/${ev.id}`, ev);
        updated++;
      } else {
        try {
          await calendarRequest('POST', '/events', ev);
        } catch (err) {
          // An event with this ID existed and was deleted (a date removed, then added back): restore it
          if (!(err instanceof CalendarError && err.status === 409)) throw err;
          await calendarRequest('PUT', `/events/${ev.id}`, ev);
        }
        created++;
      }
    } catch (err) {
      failed++;
      console.error('[calendar sync]', err instanceof Error ? err.message : err);
    }
  }

  // Classes no longer scheduled or booked. Past ones stay, as a record.
  for (const e of existing) {
    if (wanted.has(e.id)) continue;
    const startDate = e.start?.dateTime?.slice(0, 10);
    if (startDate && startDate < today) continue;
    try {
      await calendarRequest('DELETE', `/events/${e.id}`);
      deleted++;
    } catch (err) {
      if (err instanceof CalendarError && err.status === 410) continue; // already gone
      failed++;
      console.error('[calendar sync]', err instanceof Error ? err.message : err);
    }
  }

  return { created, updated, deleted, failed, total: wanted.size };
}
