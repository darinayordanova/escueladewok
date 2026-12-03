'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Minus, Plus } from '@/components/ui/icons';
import SectionHeading from '@/components/ui/SectionHeading/SectionHeading';

import styles from './CourseFAQ.module.scss';
import { answerText, type FAQItem } from './faqContent';

export type { FAQItem };

interface CourseFAQProps {
  /** The questions: a course's (src/lib/courses/courseFaq.tsx), or others, e.g. about gift vouchers. */
  items: FAQItem[];
  /** Heading for those questions. Defaults to the course page's. */
  heading?: { eyebrow: string; title: string; accent?: string };
}

/** FAQ accordion with FAQPage structured data. Renders nothing without questions. */
export default function CourseFAQ({ items, heading: customHeading }: CourseFAQProps) {
  const t = useTranslations('courseDetail.faq');
  // First answer starts open, as an example of what's inside
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const heading = customHeading ?? { eyebrow: t('eyebrow'), title: t('title'), accent: t('accent') };

  function toggle(i: number) {
    setOpenIndex((prev) => (prev === i ? null : i));
  }

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: answerText(item),
      },
    })),
  };

  if (items.length === 0) return null;

  return (
    <section className={styles.section}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <SectionHeading eyebrow={heading.eyebrow} title={heading.title} accent={heading.accent} accentOnNewLine />
      <dl className={styles.list}>
        {items.map((item, i) => {
          const isOpen = openIndex === i;
          return (
            <div key={i} className={`${styles.item} ${isOpen ? styles.itemOpen : ''}`}>
              <dt>
                <button
                  type="button"
                  className={styles.question}
                  onClick={() => toggle(i)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${i}`}
                  id={`faq-question-${i}`}
                >
                  <span>{item.q}</span>
                  {isOpen ? <Minus size={20} className={styles.icon} /> : <Plus size={20} className={styles.icon} />}
                </button>
              </dt>
              <dd
                id={`faq-answer-${i}`}
                role="region"
                aria-labelledby={`faq-question-${i}`}
                className={styles.answer}
              >
                <div className={styles.answerClip}>
                  <div className={styles.answerInner}>{typeof item.a === 'string' ? <p>{item.a}</p> : item.a}</div>
                </div>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
