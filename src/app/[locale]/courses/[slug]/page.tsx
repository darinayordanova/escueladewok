import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import CourseCard from '@/components/sections/CourseCard/CourseCard';
import CourseGrid from '@/components/sections/CourseGrid/CourseGrid';
import CourseAllergens from '@/components/sections/CourseAllergens/CourseAllergens';
import BookingWidget from '@/components/sections/CourseBooking/BookingWidget';
import { CourseBookingProvider } from '@/components/sections/CourseBooking/CourseBookingContext';
import MobileBookingBar from '@/components/sections/CourseBooking/MobileBookingBar';
import CourseFAQ from '@/components/sections/CourseFAQ/CourseFAQ';
import CourseHero from '@/components/sections/CourseHero/CourseHero';
import CourseIncluded from '@/components/sections/CourseIncluded/CourseIncluded';
import CourseReserve from '@/components/sections/CourseReserve/CourseReserve';
import CourseSections from '@/components/sections/CourseSections/CourseSections';
import Link from '@/components/ui/Link/Link';
import { courseFaqItems } from '@/lib/courses/courseFaq';
import { coursePath } from '@/lib/courses/coursePath';
import { getCourseSections, menuItemsOf } from '@/lib/courses/courseSections';
import { dayPart, getFutureDateEntries, isBookingOpen, slotSpots, toMadridISOString } from '@/lib/courses/timeslots';
import { formatPrice } from '@/lib/format';
import { portableTextToString } from '@/lib/portableTextToString';
import { sanityClient } from '@/lib/sanity/client';
import { urlFor } from '@/lib/sanity/image';
import { allCoursesQuery, confirmedBookingsForCourseQuery, courseBySlugQuery, courseFaqDefaultsQuery } from '@/lib/sanity/queries';
import { buildClassEventJsonLd, buildPageMetadata, DEFAULT_OG_IMAGE, LOCAL_BUSINESS_ID, localePath, SITE_NAME, SITE_URL, STUDIO_ADDRESS, toMetaDescription } from '@/lib/seo';
import type { BookingCountMap, Course, FaqItemDoc, Locale } from '@/types';

import styles from './page.module.scss';

const BOOKING_ID = 'book';
const HERO_ID = 'course-hero';

interface CourseDetailPageProps {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: CourseDetailPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const l = locale as Locale;
  const [course, t] = await Promise.all([
    sanityClient.fetch<Course>(courseBySlugQuery, { slug }),
    getTranslations({ locale, namespace: 'courseDetail' }),
  ]);
  if (!course) return {};

  // Without an SEO title set in Sanity, the class name gets "cooking class in Madrid" for search
  const title = course.seo?.metaTitle?.[l] || t('metaTitle', { title: course.title[l] });
  const descBlocks = course.description?.[l];
  const description = toMetaDescription(
    course.seo?.metaDescription?.[l] || (descBlocks ? portableTextToString(descBlocks) : undefined),
  );
  // The share image for this language, else the main photo, else the site's
  const shareImage = course.ogImage?.[l]?.asset ? course.ogImage[l] : course.image;
  const ogImage = shareImage ? urlFor(shareImage).width(1200).height(630).url() : DEFAULT_OG_IMAGE;

  return buildPageMetadata({
    locale,
    path: { en: coursePath(course, 'en'), es: coursePath(course, 'es') },
    title,
    description,
    image: ogImage,
  });
}

export default async function CourseDetailPage({ params, searchParams }: CourseDetailPageProps) {
  const { locale, slug } = await params;
  const l = locale as Locale;
  const [t, tNav, tAllergens] = await Promise.all([
    getTranslations({ locale, namespace: 'courseDetail' }),
    getTranslations({ locale, namespace: 'navigation' }),
    getTranslations({ locale, namespace: 'allergens' }),
  ]);

  const [course, query, allCourses, faqDefaults] = await Promise.all([
    sanityClient.fetch<Course>(courseBySlugQuery, { slug }),
    searchParams,
    sanityClient.fetch<Course[]>(allCoursesQuery),
    sanityClient.fetch<FaqItemDoc[] | null>(courseFaqDefaultsQuery),
  ]);

  if (!course) notFound();

  // One address per language: the Spanish slug on /es (when set), the main slug otherwise.
  // Anything else (e.g. the English slug on /es, or after switching language) moves there for good.
  const pagePath = coursePath(course, l);
  if (`/courses/${slug}` !== pagePath) {
    const qs = new URLSearchParams(
      Object.entries(query).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : [])),
    ).toString();
    permanentRedirect(`${localePath(locale, pagePath)}${qs ? `?${qs}` : ''}`);
  }

  // Bookings, sessions and the cart always use the main slug, whatever the page's address
  const courseSlug = course.slug.current;
  const sessionCounts = await sanityClient.fetch<{ date: string; startTime: string; confirmedCount: number }[]>(
    confirmedBookingsForCourseQuery,
    { courseSlug },
  );

  // Other public classes, soonest session first, so every course page links to the rest
  const nextDate = (c: Course) => getFutureDateEntries(c.timeSlots ?? [], c.duration)[0]?.date ?? '9999';
  const relatedCourses = (allCourses ?? [])
    .filter((c) => c.slug.current !== courseSlug)
    .sort((a, b) => nextDate(a).localeCompare(nextDate(b)))
    .slice(0, 3);

  const {
    _id, title, image, price, currency, duration, maxParticipants, instructor, description,
    allergenList, allergens, cuisine,
  } = course;
  const sections = getCourseSections(course);
  const instructorName = instructor?.[l] ?? 'Yutian Xing';
  const descriptionBlocks = description?.[l];
  const priceLabel = formatPrice(price, currency, l);

  const dateEntries = getFutureDateEntries(course.timeSlots ?? [], duration);
  // When the class usually runs, for copy like "One unforgettable evening."
  const coursePart = dateEntries[0] ? dayPart(dateEntries[0].startTime) : 'evening';

  // "YYYY-MM-DD|HH:MM" → confirmed attendees, for the booking widgets
  const bookingCounts: BookingCountMap = {};
  for (const s of sessionCounts ?? []) {
    bookingCounts[`${s.date}|${s.startTime}`] = s.confirmedCount;
  }

  const allergenNames = (allergenList ?? []).map((key) => tAllergens(key).toLocaleLowerCase(l));
  const dishCount = menuItemsOf(sections).length;

  // ─── Structured data ────────────────────────────────────────────────────────
  const ogImage = image ? urlFor(image).width(1200).height(630).url() : DEFAULT_OG_IMAGE;
  const courseUrl = `${SITE_URL}${localePath(locale, pagePath)}`;

  const hasCourseInstance = dateEntries.map((entry) => ({
    '@type': 'CourseInstance',
    courseMode: 'onsite',
    ...(duration && { duration: `PT${duration}M` }),
    startDate: toMadridISOString(entry.date, entry.startTime),
    endDate: toMadridISOString(entry.date, entry.endTime),
    location: {
      '@type': 'Place',
      name: SITE_NAME,
      address: STUDIO_ADDRESS,
    },
    instructor: {
      '@type': 'Person',
      name: instructorName,
    },
  }));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: title[l],
    description: descriptionBlocks ? portableTextToString(descriptionBlocks) : undefined,
    image: ogImage,
    url: courseUrl,
    provider: {
      '@type': 'Organization',
      '@id': LOCAL_BUSINESS_ID,
      name: SITE_NAME,
      url: SITE_URL,
    },
    ...(duration && { timeRequired: `PT${duration}M` }),
    ...(price && {
      offers: {
        '@type': 'Offer',
        price: price.toString(),
        priceCurrency: currency ?? 'EUR',
        availability: 'https://schema.org/InStock',
        url: courseUrl,
      },
    }),
    ...(hasCourseInstance.length > 0 && { hasCourseInstance }),
  };

  // One Event per upcoming session, so each date can show in Google's event listings.
  // Sessions that have closed for booking (empty and inside the cutoff) are left out.
  const plainDescription = descriptionBlocks ? portableTextToString(descriptionBlocks) : undefined;
  const eventsJsonLd = dateEntries
    .filter((entry) =>
      isBookingOpen(entry.date, entry.startTime, bookingCounts[`${entry.date}|${entry.startTime}`] ?? 0),
    )
    .map((entry) =>
      buildClassEventJsonLd({
        name: title[l],
        description: toMetaDescription(plainDescription, 300),
        image: ogImage,
        url: `${courseUrl}?date=${entry.date}&time=${entry.startTime}`,
        startDate: toMadridISOString(entry.date, entry.startTime),
        endDate: toMadridISOString(entry.date, entry.endTime),
        price,
        currency,
        spotsLeft: slotSpots(maxParticipants, bookingCounts, entry.date, entry.startTime),
        instructor: instructorName,
      }),
    );

  const ctaLabel = t('bookNow');

  const page = (
    <article className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {eventsJsonLd.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(eventsJsonLd) }}
        />
      )}

      <CourseHero
        locale={l}
        title={title[l]}
        image={image}
        cuisine={cuisine}
        instructor={instructorName}
        duration={duration}
        maxParticipants={maxParticipants}
        breadcrumbs={[
          { name: tNav('home'), path: '/' },
          { name: tNav('courses'), path: '/courses' },
          { name: title[l], path: pagePath },
        ]}
        cta={{ label: ctaLabel, href: `#${BOOKING_ID}` }}
        id={HERO_ID}
      />

      <div className={styles.shell}>
        <div className={styles.body}>
          <div className={styles.main}>
            <CourseSections sections={sections} locale={l} description={descriptionBlocks} dayPart={coursePart} />
            <CourseIncluded locale={l} />
            <CourseAllergens allergens={allergenList ?? []} notes={allergens?.[l]} locale={l} />
          </div>

          <aside className={styles.sidebar} aria-label={t('quickBooking')}>
            <div className={styles.sidebarInner}>
              <BookingWidget variant="compact" />
            </div>
          </aside>
        </div>

        <CourseReserve
          id={BOOKING_ID}
          eyebrow={t('reserve.eyebrow')}
          title={t('reserve.title')}
          lead={t(`reserve.lead.${coursePart}`, { count: dishCount })}
          note={
            allergenNames.length > 0
              ? {
                  title: t('reserve.noteTitle'),
                  text: t('reserve.contains', {
                    list: new Intl.ListFormat(l, { type: 'conjunction' }).format(allergenNames),
                  }),
                  link: { label: t('reserve.dietaryLink'), href: '/contact' },
                }
              : undefined
          }
        >
          <BookingWidget variant="wide" />
        </CourseReserve>
      </div>

      <CourseFAQ items={courseFaqItems(course.faq, faqDefaults, l)} />

      {relatedCourses.length > 0 && (
        <section className="bg-alt py-10 py-md-16" aria-labelledby="related-courses">
          <div className="container">
            <p className="overline text-center color-primary mb-4">{t('related.eyebrow')}</p>
            <h2 id="related-courses" className="h4 text-center mt-no mb-10">{t('related.title')}</h2>
            <CourseGrid
              items={relatedCourses}
              getKey={(c) => c._id}
              renderItem={(c) => <CourseCard course={c} locale={l} />}
            />
            <div className="mt-10 flex flex-justify-center flex-wrap-wrap gap-6">
              <Link href="/courses" hasArrow className="color-primary font-semibold">{t('related.viewAll')}</Link>
              <Link href="/calendar" hasArrow className="color-primary font-semibold">{t('related.calendar')}</Link>
            </div>
          </div>
        </section>
      )}

      <MobileBookingBar
        summary={priceLabel}
        note={t('perPersonLabel')}
        ctaLabel={ctaLabel}
        targetId={BOOKING_ID}
        afterId={HERO_ID}
      />
    </article>
  );

  return (
    <CourseBookingProvider
      course={{
        courseId: _id,
        courseSlug,
        pagePath,
        courseTitle: title[l],
        duration,
        maxParticipants,
        price,
        currency,
      }}
      locale={l}
      dateEntries={dateEntries}
      bookingCounts={bookingCounts}
      initialDate={typeof query.date === 'string' ? query.date : undefined}
      initialTime={typeof query.time === 'string' ? query.time : undefined}
    >
      {page}
    </CourseBookingProvider>
  );
}
