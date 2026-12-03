import { coursePath } from '@/lib/courses/coursePath';
import { expandOccurrences, withAvailability } from '@/lib/courses/timeslots';
import { portableTextToString } from '@/lib/portableTextToString';
import { sanityClient } from '@/lib/sanity/client';
import { allBookingCountsQuery, allCoursesQuery, contactPageQuery } from '@/lib/sanity/queries';
import { localePath, SITE_URL } from '@/lib/seo';
import type { BookingCountMap, ContactPage, Course, ListedOccurrence, Locale, PortableTextBlock } from '@/types';

/**
 * What AI agents and assistants read about the classes: /llms.txt and /classes.json.
 * Everything comes from Sanity at request time, so it never goes stale.
 */

export const courseUrl = (locale: Locale, course: Pick<Course, 'slug' | 'slugEs'>) =>
  `${SITE_URL}${localePath(locale, coursePath(course, locale))}`;
export const pageUrl = (locale: Locale, path: string) => `${SITE_URL}${localePath(locale, path)}`;

/** A class's link with its date and time picked, as the course cards link */
export const occurrenceUrl = (locale: Locale, occ: ListedOccurrence) =>
  `${courseUrl(locale, occ.course)}?date=${occ.date}&time=${occ.startTime}`;

/** A course's description as plain text, cut at a sentence or word near `max` characters */
export function courseSummary(course: Course, locale: Locale, max = 280): string {
  const blocks = course.description?.[locale] as PortableTextBlock[] | undefined;
  const text = blocks ? portableTextToString(blocks).replace(/\s+/g, ' ').trim() : '';
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf(' '));
  return `${cut.slice(0, end > max * 0.6 ? end + (cut[end] === '.' ? 1 : 0) : max).trim()}…`;
}

export interface Catalog {
  courses: Course[];
  /** Every upcoming class, soonest first, with spots left and whether it can still be booked */
  occurrences: ListedOccurrence[];
  contact: ContactPage | null;
}

export async function loadCatalog(): Promise<Catalog> {
  const [courses, rawCounts, contact] = await Promise.all([
    sanityClient.fetch<Course[]>(allCoursesQuery),
    sanityClient.fetch<{ courseSlug: string; date: string; startTime: string; confirmedCount: number }[]>(allBookingCountsQuery),
    sanityClient.fetch<ContactPage | null>(contactPageQuery),
  ]);

  const counts: BookingCountMap = {};
  for (const row of rawCounts ?? []) counts[`${row.courseSlug}|${row.date}|${row.startTime}`] = row.confirmedCount;

  return {
    courses: courses ?? [],
    occurrences: withAvailability(expandOccurrences(courses ?? []), counts),
    contact,
  };
}
