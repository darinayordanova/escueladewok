import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { ArrowRight } from '@/components/ui/icons';
import StatusDot from '@/components/ui/StatusDot/StatusDot';
import { Link } from '@/i18n/navigation';
import type { AvailabilityLevel } from '@/lib/courses/timeslots';
import { urlFor } from '@/lib/sanity/image';
import type { SanityImage } from '@/types';

import styles from './UpcomingClasses.module.scss';

export interface UpcomingClass {
  key: string;
  /** The course page, with the date picked when it is a session */
  href: string;
  title: string;
  image?: SanityImage;
  imageAlt: string;
  price: string;
  /** A scheduled session; without it the row is the course itself ("new dates soon") */
  session?: {
    date: string; // "YYYY-MM-DD"
    dateLabel: string; // "Tue 8 Dec"
    time: string; // "18:30 – 21:30"
    spots: { level: AvailabilityLevel; label: string };
  };
}

/**
 * The after-class page's other half: the next classes to come back to, as a short menu-like
 * list. Each row is one link to that date's booking (or to the course, when it has no dates yet).
 */
export default function UpcomingClasses({ items, hasSessions }: { items: UpcomingClass[]; hasSessions: boolean }) {
  const t = useTranslations('returnCode');

  return (
    <div className={styles.panel}>
      <h2 className={styles.title}>{t('upcomingTitle')}</h2>
      <p className={styles.note}>{t('upcomingNote')}</p>

      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.key}>
            <Link href={item.href} className={styles.row}>
              <span className={styles.thumb}>
                {item.image ? (
                  <Image
                    src={urlFor(item.image).width(240).height(240).url()}
                    alt={item.imageAlt}
                    fill
                    sizes="88px"
                    className={styles.thumbImg}
                  />
                ) : null}
              </span>

              <span className={styles.text}>
                {item.session ? (
                  <time dateTime={item.session.date} className={styles.date}>
                    {item.session.dateLabel}
                  </time>
                ) : (
                  <span className={styles.date}>{t('datesSoon')}</span>
                )}
                <span className={styles.name}>{item.title}</span>
                {item.session && (
                  <span className={styles.meta}>
                    <span>{item.session.time}</span>
                    <StatusDot level={item.session.spots.level}>{item.session.spots.label}</StatusDot>
                  </span>
                )}
              </span>

              <span className={styles.end}>
                <span className={styles.price}>{item.price}</span>
                <ArrowRight size={18} className={styles.arrow} aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Link href={hasSessions ? '/calendar' : '/courses'} className={styles.more}>
        {hasSessions ? t('calendarLink') : t('coursesLink')}
        <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </div>
  );
}
