import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import ChristmasLanding from '@/components/sections/ChristmasLanding/ChristmasLanding';
import { sanityClient } from '@/lib/sanity/client';
import { allCoursesQuery } from '@/lib/sanity/queries';
import { buildPageMetadata, SITE_URL } from '@/lib/seo';
import { isVoucherKey, sendDateFromLink } from '@/lib/vouchers';
import type { Course, Locale } from '@/types';

// Christmas gift vouchers — linked from the homepage in season and shared in ads (served at /es/navidad in Spanish: see src/i18n/localizedPaths.ts)

interface ChristmasPageProps {
  params: Promise<{ locale: string }>;
  /** Set by the cards in the envelope (?amount=) and by ads that link a send date (?send=). */
  searchParams: Promise<{ amount?: string; send?: string }>;
}

export async function generateMetadata({ params }: ChristmasPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'christmas' });
  return buildPageMetadata({
    locale,
    path: '/christmas',
    title: t('meta.title'),
    description: t('meta.description'),
    // Share card per language (1200 × 630): headline, gift cards and logo
    image: `${SITE_URL}/images/og/christmas-${locale === 'es' ? 'es' : 'en'}.jpg`,
    imageAlt: t('meta.imageAlt'),
  });
}

export default async function ChristmasPage({ params, searchParams }: ChristmasPageProps) {
  const { locale } = await params;
  const { amount, send } = await searchParams;
  const courses = await sanityClient.fetch<Course[]>(allCoursesQuery).catch(() => []);
  const initial = {
    voucherKey: isVoucherKey(amount) ? amount : undefined,
    sendDate: sendDateFromLink(send),
  };
  return <ChristmasLanding courses={courses} locale={locale as Locale} initial={initial} />;
}
