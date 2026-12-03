import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import CalendarView from '@/components/sections/CalendarView/CalendarView';
import PageHeader from '@/components/sections/PageHeader/PageHeader';
import { coursePath } from '@/lib/courses/coursePath';
import { expandOccurrences, isBookingOpen, toMadridISOString } from '@/lib/courses/timeslots';
import { sanityClient } from '@/lib/sanity/client';
import { urlFor } from '@/lib/sanity/image';
import { allBookingCountsQuery, allCoursesQuery } from '@/lib/sanity/queries';
import { buildClassEventJsonLd, buildPageMetadata, DEFAULT_OG_IMAGE, localePath, SITE_URL } from '@/lib/seo';
import type { Course, Locale } from '@/types';


interface CalendarPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: CalendarPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'calendar' });

  return buildPageMetadata({
    locale,
    path: '/calendar',
    title: t('metaTitle'),
    description: t('metaDescription'),
  });
}

export default async function CalendarPage({ params }: CalendarPageProps) {
  const { locale } = await params;
  const l = locale as Locale;
  const [t, tNav] = await Promise.all([
    getTranslations({ locale, namespace: 'calendar' }),
    getTranslations({ locale, namespace: 'navigation' }),
  ]);

  const [courses, rawCounts] = await Promise.all([
    sanityClient.fetch<Course[]>(allCoursesQuery),
    sanityClient.fetch<{ courseSlug: string; date: string; startTime: string; confirmedCount: number }[]>(allBookingCountsQuery),
  ]);
  const occurrences = expandOccurrences(courses ?? []);

  const bookingCounts: Record<string, number> = {};
  for (const row of rawCounts ?? []) {
    bookingCounts[`${row.courseSlug}|${row.date}|${row.startTime}`] = row.confirmedCount;
  }

  const eventsJsonLd = occurrences
    .filter((occ) => !occ.course.corporateEvent)
    .flatMap((occ) => {
      const confirmedCount = bookingCounts[`${occ.course.slug.current}|${occ.date}|${occ.startTime}`] ?? 0;
      if (!isBookingOpen(occ.date, occ.startTime, confirmedCount)) return [];

      return [
        buildClassEventJsonLd({
          name: occ.course.title[l],
          image: occ.course.image ? urlFor(occ.course.image).width(1200).height(630).url() : DEFAULT_OG_IMAGE,
          url: `${SITE_URL}${localePath(locale, coursePath(occ.course, locale))}?date=${occ.date}&time=${occ.startTime}`,
          startDate: toMadridISOString(occ.date, occ.startTime),
          endDate: toMadridISOString(occ.date, occ.endTime),
          price: occ.course.price,
          currency: occ.course.currency,
          spotsLeft: Math.max(0, occ.course.maxParticipants - confirmedCount),
          instructor: occ.course.instructor?.[l],
        }),
      ];
    });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(eventsJsonLd) }}
      />
      <PageHeader
        locale={locale}
        title={t('pageTitle')}
        description={t('pageDescription')}
        breadcrumbs={[
          { name: tNav('home'), path: '/' },
          { name: tNav('calendar'), path: '/calendar' },
        ]}
        breadcrumbsLabel={tNav('breadcrumb')}
      />
      <div className="container pt-10 pb-16">
        <CalendarView occurrences={occurrences} locale={l} />
      </div>
    </>
  );
}
