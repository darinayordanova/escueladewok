import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { FAQ_EMAIL, answerText } from '@/components/sections/CourseFAQ/faqContent';
import FaqExplorer, { type FaqEntry } from '@/components/sections/FaqExplorer/FaqExplorer';
import Breadcrumbs from '@/components/ui/Breadcrumbs/Breadcrumbs';
import { toFaqItems } from '@/lib/courses/courseFaq';
import { sanityClient } from '@/lib/sanity/client';
import { courseFaqDefaultsQuery } from '@/lib/sanity/queries';
import { buildPageMetadata } from '@/lib/seo';
import type { FaqItemDoc, Locale } from '@/types';

const VOUCHER_QUESTIONS = ['redeem', 'valid', 'difference', 'printed', 'otherDay', 'preview'] as const;

interface FaqPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
}

export async function generateMetadata({ params }: FaqPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'faqPage' });
  return buildPageMetadata({ locale, path: '/faq', title: t('metaTitle'), description: t('metaDescription') });
}

export default async function FaqPage({ params, searchParams }: FaqPageProps) {
  const { locale } = await params;
  const { q } = await searchParams;
  const [t, tNav, classDefaults] = await Promise.all([
    getTranslations({ locale, namespace: 'faqPage' }),
    getTranslations({ locale, namespace: 'navigation' }),
    sanityClient.fetch<FaqItemDoc[] | null>(courseFaqDefaultsQuery),
  ]);
  const l = (locale === 'en' ? 'en' : 'es') satisfies Locale;

  // Class questions are the course FAQ defaults in Sanity; voucher questions live in the messages
  const entries: FaqEntry[] = [
    ...toFaqItems(classDefaults, l).map((item, i) => ({
      id: `class-${i + 1}`,
      category: 'classes',
      question: item.q,
      answer: item.a,
      text: answerText(item),
    })),
    ...VOUCHER_QUESTIONS.map((key) => ({
      id: `voucher-${key.toLowerCase()}`,
      category: 'vouchers',
      question: t(`vouchers.${key}.q`),
      answer: t(`vouchers.${key}.a`),
      text: t(`vouchers.${key}.a`),
    })),
  ];

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries.map((entry) => ({
      '@type': 'Question',
      name: entry.question,
      acceptedAnswer: { '@type': 'Answer', text: entry.text },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <FaqExplorer
        breadcrumb={
          <Breadcrumbs
            locale={locale}
            align="start"
            ariaLabel={tNav('breadcrumb')}
            trail={[
              { name: tNav('home'), path: '/' },
              { name: tNav('faq'), path: '/faq' },
            ]}
          />
        }
        email={FAQ_EMAIL}
        entries={entries}
        categories={[
          { key: 'classes', label: t('categories.classes') },
          { key: 'vouchers', label: t('categories.vouchers') },
        ]}
        initialQuery={typeof q === 'string' ? q.slice(0, 100) : ''}
      />
    </>
  );
}
