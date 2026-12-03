'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { Link, usePathname } from '@/i18n/navigation';
import { lockScroll } from '@/lib/scrollLock';

import styles from './Header.module.scss';
import { isActivePath } from './isActivePath';
import LanguageSwitcher from './LanguageSwitcher';


const NAV_LINKS = [
  { href: '/' as const, key: 'home' },
  { href: '/courses' as const, key: 'courses' },
  { href: '/calendar' as const, key: 'calendar' },
  { href: '/corporate' as const, key: 'corporate' },
  { href: '/vouchers' as const, key: 'vouchers' },
  { href: '/about' as const, key: 'about' },
  { href: '/contact' as const, key: 'contact' },
] as const;

export default function MobileMenu() {
  const t = useTranslations('navigation');
  const tA11y = useTranslations('common.a11y');
  const pathname = usePathname();
  const menuRef = useRef<HTMLDivElement>(null);

  // The page the menu was opened on: navigating anywhere else closes it
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean | ((was: boolean) => boolean)) =>
    setOpenOn((typeof next === 'function' ? next(open) : next) ? pathname : null);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpenOn(null);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Prevent body scroll when open
  useEffect(() => (open ? lockScroll() : undefined), [open]);

  return (
    <>
      <button
        className={styles.burgerButton}
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((v) => !v)}
      >
        <span className={[styles.burgerBar, open ? styles.burgerBarTop : ''].filter(Boolean).join(' ')} />
        <span className={[styles.burgerBar, open ? styles.burgerBarMid : ''].filter(Boolean).join(' ')} />
        <span className={[styles.burgerBar, open ? styles.burgerBarBot : ''].filter(Boolean).join(' ')} />
      </button>

      {open && (
        <div
          className={styles.mobileOverlay}
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}

      <div
        id="mobile-menu"
        ref={menuRef}
        className={[styles.mobileMenu, open ? styles.mobileMenuOpen : ''].filter(Boolean).join(' ')}
        aria-hidden={!open}
      >
        <nav aria-label={tA11y('mobileNav')}>
          <ul className={styles.mobileNavList}>
            {NAV_LINKS.map(({ href, key }) => (
              <li key={key}>
                <Link
                  href={href}
                  className={styles.mobileNavLink}
                  aria-current={isActivePath(pathname, href) ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                >
                  {t(key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.mobileLang}>
          <LanguageSwitcher />
        </div>
      </div>
    </>
  );
}
