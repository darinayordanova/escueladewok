import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import AtHomeLanding from '@/components/sections/AtHomeLanding/AtHomeLanding';
import { BASE_PRICE } from '@/components/sections/AtHomeLanding/pricing';
import { formatPrice } from '@/lib/format';
import { buildPageMetadata } from '@/lib/seo';
import type { Locale } from '@/types';

interface AtHomePageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: AtHomePageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'atHomePage' });

  // No designed share image yet: the default one (add public/images/og/at-home-<en|es>.jpg and pageOgImage)
  return buildPageMetadata({
    locale,
    path: '/at-home',
    // Written for the searches it should show up for: birthdays, hen parties, party ideas, a private chef
    title: t('meta.title'),
    description: t('meta.description', { price: formatPrice(BASE_PRICE, 'EUR', locale) }),
  });
}

export default async function AtHomePage({ params }: AtHomePageProps) {
  const { locale } = await params;
  return <AtHomeLanding locale={locale as Locale} />;
}
