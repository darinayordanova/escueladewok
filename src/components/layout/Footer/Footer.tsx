import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';

import CookieSettingsLink from '@/components/layout/CookieBanner/CookieSettingsLink';
import NewsletterForm from '@/components/sections/NewsletterForm/NewsletterForm';
import { Facebook, Instagram, Mail, MapPin, Phone } from '@/components/ui/icons';
import { Link } from '@/i18n/navigation';
import { sanityClient } from '@/lib/sanity/client';
import { contactPageQuery } from '@/lib/sanity/queries';
import type { ContactPage, Locale } from '@/types';

import styles from './Footer.module.scss';

export default async function Footer() {
  const locale = (await getLocale()) as Locale;

  const [t, tNav, tLegal, tNews, contact, tA11y] = await Promise.all([
    getTranslations('footer'),
    getTranslations('navigation'),
    getTranslations('legal'),
    getTranslations('newsletter'),
    sanityClient.fetch<ContactPage>(contactPageQuery),
    getTranslations('common.a11y'),
  ]);

  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.grid}`}>
        {/* ── Brand ─────────────────────────────────────────────────────── */}
        <div className={styles.brand}>
          <Link href="/" className={styles.logoLink} aria-label={tA11y('homeLink')}>
            <Image
              src="/logo-footer.svg"
              alt="Wok Lab"
              width={110}
              height={66}
              className={styles.logo}
            />
          </Link>
          <p className={styles.tagline}>{t('tagline')}</p>

          <div className={styles.social}>
            <a
              href="https://www.instagram.com/woklab.es"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.socialLink}
              aria-label="Instagram"
            >
              <Instagram size={20} />
            </a>
            <a
              href="https://www.facebook.com/profile.php?id=61573209041792"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.socialLink}
              aria-label="Facebook"
            >
              <Facebook size={20} />
            </a>
          </div>

          {/* Contact details — pulled from Sanity */}
          <address className={styles.contactBlock}>
            {contact?.email && (
              <a href={`mailto:${contact.email}`} className={styles.contactLine}>
                <Mail className={styles.contactIcon} size={16} />
                {contact.email}
              </a>
            )}
            {contact?.phone && (
              <a href={`tel:${contact.phone}`} className={styles.contactLine}>
                <Phone className={styles.contactIcon} size={16} />
                {contact.phone}
              </a>
            )}
            {contact?.address?.[locale] && (
              <span className={styles.contactLine}>
                <MapPin className={styles.contactIcon} size={16} />
                {contact.address[locale]}
              </span>
            )}
          </address>
        </div>

        {/* ── Pages ─────────────────────────────────────────────────────── */}
        <div className={styles.navs}>
          <nav aria-label={tA11y('footerPages')}>
            <p className={styles.colHeading}>{t('pages')}</p>
            <ul className={styles.linkList}>
              {(
                [
                  ['/', tNav('home')],
                  ['/courses', tNav('courses')],
                  ['/calendar', tNav('calendar')],
                  ['/corporate', tNav('corporate')],
                  ['/at-home', tNav('atHome')],
                  ['/about', tNav('about')],
                  ['/faq', tNav('faq')],
                  ['/contact', tNav('contact')],
                ] as [string, string][]
              ).map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className={styles.link}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* ── Newsletter, with the legal links in one row under it ─────────── */}
        <div className={styles.newsletterCol}>
          <section
            className={styles.newsletter}
            aria-labelledby="footer-newsletter-title"
            data-newsletter-footer
          >
            <div className={styles.newsletterIntro}>
              <h2 id="footer-newsletter-title" className={styles.newsletterTitle}>
                {tNews('title')}
              </h2>
              <p className={styles.newsletterSub}>{tNews('sub')}</p>
            </div>
            <NewsletterForm source="footer" tone="dark" />
          </section>

          {/* The nav's name stands in for the old "Legal" heading */}
          <nav aria-label={tA11y('footerLegal')} className={styles.legal}>
            <ul className={styles.legalList}>
              <li>
                <Link href="/terms" className={styles.link}>
                  {tLegal('terms')}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className={styles.link}>
                  {tLegal('privacy')}
                </Link>
              </li>
              <li>
                <CookieSettingsLink label={tLegal('cookies')} className={`${styles.link} ${styles.linkButton}`} />
              </li>
            </ul>
          </nav>
        </div>
      </div>

      {/* ── Bottom bar ────────────────────────────────────────────────────── */}
      <div className={styles.bottom}>
        <div className="container">
          <p className={styles.copy}>
            &copy; {year} Wok Lab.&nbsp;{t('rights')}
          </p>
        </div>
      </div>
    </footer>
  );
}
