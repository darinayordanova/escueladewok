import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import ReturnCode from '@/components/sections/ReturnCode/ReturnCode';
import UpcomingClasses, { type UpcomingClass } from '@/components/sections/ReturnCode/UpcomingClasses';
import { coursePath } from '@/lib/courses/coursePath';
import { availabilityLevel, expandOccurrences, formatDate, withAvailability } from '@/lib/courses/timeslots';
import { formatPrice } from '@/lib/format';
import { sanityClient } from '@/lib/sanity/client';
import { allBookingCountsQuery, allCoursesQuery } from '@/lib/sanity/queries';
import { buildPageMetadata } from '@/lib/seo';
import type { BookingCountMap, Course, Locale } from '@/types';

/** How many classes the page lists beside the form */
const SHOWN = 4;

interface ThankYouPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: ThankYouPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'returnCode' });
  return {
    ...buildPageMetadata({ locale, path: '/thank-you', title: t('metaTitle') }),
    // Only for guests who scanned the QR code at the end of a class
    robots: { index: false, follow: false },
  };
}

/**
 * The after-class page, reached from the QR code shown at the end of a class
 * (woklab.es/gracias): 10% off the next booking, sent by email, beside the next
 * classes that can still be booked. With none scheduled, the courses themselves.
 */
export default async function ThankYouPage({ params }: ThankYouPageProps) {
  const { locale } = await params;
  const l: Locale = locale === 'en' ? 'en' : 'es';

  const [tDetail, courses, rawCounts] = await Promise.all([
    getTranslations({ locale, namespace: 'courseDetail' }),
    sanityClient.fetch<Course[]>(allCoursesQuery),
    sanityClient.fetch<{ courseSlug: string; date: string; startTime: string; confirmedCount: number }[]>(allBookingCountsQuery),
  ]);

  const bookingCounts: BookingCountMap = {};
  for (const row of rawCounts ?? []) {
    bookingCounts[`${row.courseSlug}|${row.date}|${row.startTime}`] = row.confirmedCount;
  }

  const dateLocale = l === 'es' ? 'es-ES' : 'en-GB';
  const base = (course: Course) => ({
    title: course.title[l],
    image: course.image,
    imageAlt: course.image?.alt?.[l] ?? course.title[l],
    price: formatPrice(course.price, course.currency, l),
  });

  // The next sessions with a seat left, soonest first
  const sessions: UpcomingClass[] = withAvailability(expandOccurrences(courses ?? []), bookingCounts)
    .filter((occ) => occ.bookingOpen && occ.spotsLeft > 0)
    .slice(0, SHOWN)
    .map((occ) => ({
      ...base(occ.course),
      key: `${occ.course._id}-${occ.date}-${occ.startTime}`,
      href: `${coursePath(occ.course, l)}?date=${occ.date}&time=${occ.startTime}`,
      session: {
        date: occ.date,
        dateLabel: formatDate(occ.date, dateLocale, { weekday: 'short', day: 'numeric', month: 'short' }),
        time: `${occ.startTime} – ${occ.endTime}`,
        spots: {
          level: availabilityLevel(occ.spotsLeft, occ.course.maxParticipants),
          label:
            occ.spotsLeft === 1
              ? tDetail('spotsLeft', { count: occ.spotsLeft })
              : tDetail('spotsLeftPlural', { count: occ.spotsLeft }),
        },
      },
    }));

  // Nothing scheduled: the classes themselves (newest first, as the query returns them)
  const items: UpcomingClass[] = sessions.length
    ? sessions
    : (courses ?? []).slice(0, SHOWN).map((course) => ({ ...base(course), key: course._id, href: coursePath(course, l) }));

  return (
    <ReturnCode upcoming={items.length > 0 ? <UpcomingClasses items={items} hasSessions={sessions.length > 0} /> : undefined} />
  );
}
