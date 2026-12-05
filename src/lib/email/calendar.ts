// "Add to calendar" for the booking emails: Google and Outlook links that open the event
// filled in, and an .ics invite attached to the email (Apple Calendar and most other apps).

import { toMadridISOString } from '@/lib/courses/timeslots';
import type { Locale } from '@/types';

import { escapeHtml, STUDIO_LINE } from './layout';

export interface ClassEvent {
  courseName: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** "19:30 – 22:30" */
  timeRange: string;
  guests: number;
  locale: Locale;
}

const TEXT: Record<Locale, { title: string; google: string; outlook: string; apple: string; details: (n: number) => string }> = {
  en: {
    title: 'Add it to your calendar',
    google: 'Google Calendar',
    outlook: 'Outlook',
    apple: 'Apple Calendar & others: open the invite attached to this email (.ics).',
    details: (n) => `Cooking class at Wok Lab for ${n} ${n === 1 ? 'person' : 'people'}. Questions? Reply to your booking email or write to info@woklab.es.`,
  },
  es: {
    title: 'Añádela a tu calendario',
    google: 'Google Calendar',
    outlook: 'Outlook',
    apple: 'Apple Calendar y otros: abre la invitación adjunta a este email (.ics).',
    details: (n) => `Clase de cocina en Wok Lab para ${n} ${n === 1 ? 'persona' : 'personas'}. ¿Dudas? Responde al email de tu reserva o escribe a info@woklab.es.`,
  },
};

const LOCATION = `Wok Lab, ${STUDIO_LINE}`;

function times(e: ClassEvent) {
  const [start, end = start] = e.timeRange.split(/\s*[–-]\s*/);
  const startIso = new Date(toMadridISOString(e.date, start)).toISOString();
  let endMs = Date.parse(toMadridISOString(e.date, end));
  if (endMs <= Date.parse(startIso)) endMs = Date.parse(startIso) + 3 * 60 * 60 * 1000; // no end time given
  return { start: startIso, end: new Date(endMs).toISOString() };
}

/** "2026-12-22T18:30:00.000Z" → "20261222T183000Z" */
const stamp = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const title = (e: ClassEvent) => `Wok Lab: ${e.courseName}`;

export function googleCalendarUrl(e: ClassEvent) {
  const { start, end } = times(e);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title(e),
    dates: `${stamp(start)}/${stamp(end)}`,
    details: TEXT[e.locale].details(e.guests),
    location: LOCATION,
    ctz: 'Europe/Madrid',
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function outlookCalendarUrl(e: ClassEvent) {
  const { start, end } = times(e);
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: title(e),
    startdt: start,
    enddt: end,
    body: TEXT[e.locale].details(e.guests),
    location: LOCATION,
  });
  return `https://outlook.live.com/calendar/0/action/compose?${params}`;
}

/** iCalendar text: escape \ ; , and new lines */
const icsText = (value: string) => value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

/** One .ics invite holding every class of the email */
export function icsAttachment(events: ClassEvent[]) {
  const now = stamp(new Date().toISOString());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wok Lab//Bookings//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of events) {
    const { start, end } = times(e);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${stamp(start)}-${e.courseName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}@woklab.es`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${icsText(title(e))}`,
      `DESCRIPTION:${icsText(TEXT[e.locale].details(e.guests))}`,
      `LOCATION:${icsText(LOCATION)}`,
      // A reminder the day before
      'BEGIN:VALARM',
      'TRIGGER:-PT24H',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsText(title(e))}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return {
    filename: events.length > 1 ? 'wok-lab-classes.ics' : 'wok-lab-class.ics',
    content: Buffer.from(lines.join('\r\n')).toString('base64'),
    contentType: 'text/calendar; charset=utf-8; method=PUBLISH',
  };
}

const RED = '#860A15';
const MUTED = '#7A5C5C';
const pill = (label: string, href: string) =>
  `<a href="${escapeHtml(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:8px 16px;border:1px solid ${RED};border-radius:999px;font-size:14px;font-weight:600;color:${RED};text-decoration:none;">${label}</a>`;

/**
 * Calendar links for one class. `withNote` adds the line about the attached .ics:
 * give it to the last block only when an email has several classes.
 */
export function calendarLinks(e: ClassEvent, { heading = true, withNote = true } = {}) {
  const t = TEXT[e.locale];
  return [
    heading ? `<p style="margin:0 0 10px;font-size:14px;font-weight:600;color:#1A0E0E;">📅 ${t.title}</p>` : '',
    `<div style="margin:0 0 ${withNote ? 4 : 16}px;">${pill(t.google, googleCalendarUrl(e))}${pill(t.outlook, outlookCalendarUrl(e))}</div>`,
    withNote ? `<p style="margin:0 0 24px;font-size:13px;color:${MUTED};">${t.apple}</p>` : '',
  ].join('');
}
