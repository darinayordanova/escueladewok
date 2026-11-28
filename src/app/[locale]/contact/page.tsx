import type { Metadata } from 'next';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

import ContactForm from '@/components/sections/ContactForm/ContactForm';
import Breadcrumbs from '@/components/ui/Breadcrumbs/Breadcrumbs';
import { ArrowRight, Instagram, Mail, MapPin, Phone } from '@/components/ui/icons';
import { sanityClient } from '@/lib/sanity/client';
import { contactPageQuery } from '@/lib/sanity/queries';
import { buildPageMetadata } from '@/lib/seo';
import type { ContactPage, Locale } from '@/types';
import dumplings from '@public/images/hero.webp';

import styles from './page.module.scss';

// Where the classes happen. The street is set large; Google gets the full address.
const STREET = 'Conde Duque, 10';
const MAP_QUERY = 'Calle del Conde Duque 10, 28015 Madrid, Spain';
const INSTAGRAM = { handle: '@woklab.es', url: 'https://www.instagram.com/woklab.es' };

const mapsUrl = {
  open: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAP_QUERY)}`,
  embed: (lang: string) => `https://maps.google.com/maps?q=${encodeURIComponent(MAP_QUERY)}&z=16&hl=${lang}&output=embed`,
};

interface ContactPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: ContactPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'contact' });
  const page = await sanityClient.fetch<ContactPage>(contactPageQuery);
  const l = locale as Locale;

  return buildPageMetadata({
    locale,
    path: '/contact',
    title: page?.title?.[l] ?? t('pageTitle'),
    description: page?.subtitle?.[l] ?? t('pageDescription'),
  });
}

export default async function ContactPageRoute({ params }: ContactPageProps) {
  const { locale } = await params;
  const [t, tNav, page] = await Promise.all([
    getTranslations({ locale, namespace: 'contact' }),
    getTranslations({ locale, namespace: 'navigation' }),
    sanityClient.fetch<ContactPage>(contactPageQuery),
  ]);
  const l = locale as Locale;

  const reach = [
    page?.email && { href: `mailto:${page.email}`, icon: <Mail size={18} />, label: t('reach.email'), value: page.email },
    page?.phone && { href: `tel:${page.phone.replace(/\s+/g, '')}`, icon: <Phone size={18} />, label: t('reach.phone'), value: page.phone },
    { href: INSTAGRAM.url, icon: <Instagram size={18} />, label: t('reach.instagram'), value: INSTAGRAM.handle, external: true },
  ].filter(Boolean) as { href: string; icon: React.ReactNode; label: string; value: string; external?: boolean }[];

  return (
    <>
      {/* ─── Header: short, so the form is on the first screen ───────────── */}
      <section className={styles.top}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <Breadcrumbs
              locale={locale}
              align="start"
              ariaLabel={tNav('breadcrumb')}
              trail={[
                { name: tNav('home'), path: '/' },
                { name: tNav('contact'), path: '/contact' },
              ]}
            />
            <p className={styles.eyebrow}>{t('hero.eyebrow')}</p>
            <h1 className={styles.title}>
              {t('hero.title')} <em className={styles.accent}>{t('hero.accent')}</em>
            </h1>
            {page?.subtitle?.[l] && <p className={styles.lead}>{page.subtitle[l]}</p>}
          </div>
          <Image
            src={dumplings}
            alt=""
            sizes="(min-width: 1024px) 340px, 0px"
            className={styles.headerImage}
            priority
          />
        </header>

        {/* ─── The form, with every other way to reach us beside it ───────── */}
        <div className={styles.main}>
          <aside className={styles.aside}>
            <ul className={styles.reach}>
              {reach.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className={styles.reachRow}
                    {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    <span className={styles.reachIcon}>{item.icon}</span>
                    <span className={styles.reachText}>
                      <span className={styles.reachLabel}>{item.label}</span>
                      <span className={styles.reachValue}>{item.value}</span>
                    </span>
                    <ArrowRight size={18} className={styles.reachArrow} />
                  </a>
                </li>
              ))}
            </ul>

            {/* Where we are: one compact row, then the map */}
            <div className={styles.visit}>
              <div className={styles.visitRow}>
                <span className={styles.reachIcon}>
                  <MapPin size={18} />
                </span>
                <div className={styles.reachText}>
                  <span className={styles.reachLabel}>{t('visit.eyebrow')}</span>
                  <h2 className={styles.reachValue}>{STREET}</h2>
                  {page?.address?.[l] && <p className={styles.address}>{page.address[l]}</p>}
                </div>
                <a
                  href={mapsUrl.open}
                  className={styles.mapsButton}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('visit.open')}
                  title={t('visit.open')}
                >
                  <ArrowRight size={18} />
                </a>
              </div>

              <div className={styles.map}>
                <iframe
                  src={mapsUrl.embed(l)}
                  title={t('visit.mapTitle')}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
            </div>
          </aside>

          <div className={styles.formArea}>
            <h2 id="contact-form-title" className={styles.formTitle}>
              {page?.formTitle?.[l] ?? t('form.title')}
            </h2>
            <ContactForm successMessage={page?.successMessage?.[l]} />
          </div>
        </div>
      </section>
    </>
  );
}
