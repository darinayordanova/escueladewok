import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import PageHeader from '@/components/sections/PageHeader/PageHeader';
import VoucherBuilder from '@/components/sections/VoucherBuilder/VoucherBuilder';
import { buildPageMetadata, localePath, pageOgImage, SITE_NAME, SITE_URL } from '@/lib/seo';
import { isVoucherKey, sendDateFromLink, VOUCHER_OPTIONS } from '@/lib/vouchers';
import { isVoucherTheme } from '@/lib/voucherThemes';

interface VouchersPageProps {
  params: Promise<{ locale: string }>;
  /** Links can preselect: ?amount=classVoucher&theme=christmas&send=2026-12-25 */
  searchParams: Promise<{ amount?: string; theme?: string; send?: string }>;
}

export async function generateMetadata({ params }: VouchersPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'vouchers' });

  return buildPageMetadata({
    locale,
    path: '/vouchers',
    image: pageOgImage('vouchers', locale),
    title: t('metaTitle'),
    description: t('metaDescription'),
  });
}

export default async function VouchersPage({ params, searchParams }: VouchersPageProps) {
  const { locale } = await params;
  const { amount, theme, send } = await searchParams;
  const sendDate = sendDateFromLink(send);
  const [t, tNav] = await Promise.all([
    getTranslations({ locale, namespace: 'vouchers' }),
    getTranslations({ locale, namespace: 'navigation' }),
  ]);

  // For search engines and AI assistants: the voucher, one offer per amount
  const pageUrl = `${SITE_URL}${localePath(locale, '/vouchers')}`;
  const voucherJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${SITE_NAME} ${t('pageTitle')}`,
    description: t('metaDescription'),
    url: pageUrl,
    image: pageOgImage('vouchers', locale),
    brand: { '@type': 'Brand', name: SITE_NAME },
    offers: VOUCHER_OPTIONS.map((option) => ({
      '@type': 'Offer',
      name: t(`options.${option.key}`),
      price: option.amount,
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
      url: `${pageUrl}?amount=${option.key}`,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(voucherJsonLd) }} />
      <PageHeader
        locale={locale}
        title={t('pageTitle')}
        description={t('pageDescription')}
        breadcrumbs={[
          { name: tNav('home'), path: '/' },
          { name: tNav('vouchers'), path: '/vouchers' },
        ]}
        breadcrumbsLabel={tNav('breadcrumb')}
      />
      <div className="container pt-10 pb-16">
        <VoucherBuilder
          locale={locale}
          initial={{
            voucherKey: isVoucherKey(amount) ? amount : undefined,
            theme: isVoucherTheme(theme) ? theme : undefined,
            sendDate,
          }}
        />
      </div>
    </>
  );
}
