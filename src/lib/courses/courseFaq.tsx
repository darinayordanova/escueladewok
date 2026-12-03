import { PortableText } from '@portabletext/react';

import type { FAQItem } from '@/components/sections/CourseFAQ/faqContent';
import { portableTextToString } from '@/lib/portableTextToString';
import type { FaqItemDoc, Locale } from '@/types';

/**
 * Sanity FAQ questions as the FAQ accordion takes them, in one language. A question
 * missing its text or answer in that language is left out. Server components only.
 */
export function toFaqItems(items: FaqItemDoc[] | null | undefined, locale: Locale): FAQItem[] {
  return (items ?? []).flatMap((item) => {
    const q = item.question?.[locale]?.trim();
    const blocks = item.answer?.[locale];
    if (!q || !blocks?.length) return [];
    return [{ q, a: <PortableText value={blocks} />, text: portableTextToString(blocks) }];
  });
}

/** A course's own questions, or the defaults when its FAQ list is empty. */
export function courseFaqItems(
  courseFaq: FaqItemDoc[] | null | undefined,
  defaults: FaqItemDoc[] | null | undefined,
  locale: Locale,
): FAQItem[] {
  return toFaqItems(courseFaq?.length ? courseFaq : defaults, locale);
}
