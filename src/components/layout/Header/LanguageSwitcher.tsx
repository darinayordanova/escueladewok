'use client';

import { useLocale } from 'next-intl';

import { localizePath, routePath } from '@/i18n/localizedPaths';
import { Link, usePathname } from '@/i18n/navigation';

import styles from './Header.module.scss';

const LOCALES = [
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
] as const;

export default function LanguageSwitcher() {
  const locale = useLocale();
  // The same page in the other language, with its own slug where it has one (/christmas ↔ /navidad)
  const route = routePath(usePathname(), locale);

  return (
    <div className={styles.languageSwitcher} aria-label="Language switcher">
      {LOCALES.map(({ code, label }) => (
        <Link
          key={code}
          href={localizePath(route, code)}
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
