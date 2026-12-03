'use client';

import { useLocale, useTranslations } from 'next-intl';

import { Link, usePathname } from '@/i18n/navigation';

import styles from './Header.module.scss';

const LOCALES = [
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
] as const;

export default function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations('common.a11y');
  // The same page in the other language; Link writes it with that language's slug (/christmas ↔ /navidad)
  const route = usePathname();

  return (
    <div className={styles.languageSwitcher} aria-label={t('languageSwitcher')}>
      {LOCALES.map(({ code, label }) => (
        <Link
          key={code}
          href={route}
          locale={code}
          className={[styles.langButton, locale === code ? styles.langButtonActive : '']
            .filter(Boolean)
            .join(' ')}
          aria-current={locale === code ? 'true' : undefined}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}
