import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import type { CSSProperties } from 'react';

import CourseFAQ from '@/components/sections/CourseFAQ/CourseFAQ';
import Breadcrumbs from '@/components/ui/Breadcrumbs/Breadcrumbs';
import Button from '@/components/ui/Button/Button';
import { ArrowRight, Check, Mail, Phone } from '@/components/ui/icons';
import Reveal from '@/components/ui/Reveal/Reveal';
import { offeredDates } from '@/lib/corporate/availability';
import { formatPrice } from '@/lib/format';
import { urlFor } from '@/lib/sanity/image';
import { LOCAL_BUSINESS_ID, localePath, SITE_URL } from '@/lib/seo';
import type { Locale } from '@/types';

import AtHomeBookingForm from './AtHomeBookingForm';
import styles from './AtHomeLanding.module.scss';
import MenuLink from './MenuLink';
import { COURSES, DEFAULT_MENU, MENUS, MIN_GUESTS } from './options';
import { BASE_GUESTS, BASE_PRICE, EXTRA_GUEST_PRICE } from './pricing';

const FORM_ID = 'book';
const CONTACT_EMAIL = 'info@woklab.es';
const CONTACT_PHONE = '+34 613 336 432';

// Photos from the course pages in Sanity (asset ids), so they come resized and cropped from its CDN
const photo = (ref: string, width: number, height: number) =>
  urlFor({ _type: 'image', asset: { _type: 'reference', _ref: ref } }).width(width).height(height).fit('crop').auto('format').quality(80).url();
const PHOTOS = {
  hero: 'image-1647118c1834bf62185747817a5a306e3487bf4c-1200x1600-jpg',
  table: 'image-4c635595da4f9838fac6993233bee413ae527900-5616x3744-jpg',
  wok: 'image-3b54e88cc26b04fb460806ac9ffaea205d0ee466-5176x2936-jpg',
};

const WE_BRING = ['ingredients', 'kit', 'recipes', 'aprons', 'cleanUp'] as const;
const YOU_BRING = ['table', 'guests', 'drinks'] as const;
const TIMELINE = ['arrive', 'cook', 'eat', 'leave'] as const;
/** What people book it for: real copy on the page for the searches it should rank for */
const OCCASIONS = ['birthday', 'hen', 'friends', 'family', 'date'] as const;
const QUESTIONS = ['price', 'payment', 'birthday', 'kitchen', 'where', 'diets', 'size', 'experience'] as const;

/** A private class in the customer's own kitchen: what the chef brings, how the evening runs, the menus, occasions, the booking form. */
export default async function AtHomeLanding({ locale }: { locale: Locale }) {
  const [t, tNav, dates] = await Promise.all([
    getTranslations({ locale, namespace: 'atHomePage' }),
    getTranslations({ locale, namespace: 'navigation' }),
    // The chefs' calendar: how far ahead it goes, the days closed, the days already busy
    offeredDates(),
  ]);
  const mark = (chunks: React.ReactNode) => <span className={styles.mark}>{chunks}</span>;
  // The price list (pricing.ts), for the copy that quotes it
  const euros = (amount: number) => formatPrice(amount, 'EUR', locale);
  const priceAnswer = t('faq.items.price.a', {
    base: euros(BASE_PRICE),
    baseGuests: BASE_GUESTS,
    extra: euros(EXTRA_GUEST_PRICE),
  });

  // For search engines and AI assistants: the service, what it's booked for, where, the menus and the price
  const pageUrl = `${SITE_URL}${localePath(locale, '/at-home')}`;
  const serviceJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': `${pageUrl}#service`,
    name: t('meta.title'),
    alternateName: t('meta.alternateNames').split(' | '),
    serviceType: t('meta.serviceType'),
    description: t('meta.description', { price: euros(BASE_PRICE) }),
    url: pageUrl,
    image: photo(PHOTOS.hero, 1200, 630),
    provider: { '@id': LOCAL_BUSINESS_ID },
    areaServed: { '@type': 'City', name: 'Madrid' },
    availableLanguage: ['en', 'es'],
    audience: OCCASIONS.map((occasion) => ({ '@type': 'Audience', audienceType: t(`occasions.items.${occasion}.name`) })),
    offers: {
      '@type': 'Offer',
      url: `${pageUrl}#${FORM_ID}`,
      priceCurrency: 'EUR',
      price: BASE_PRICE,
      priceSpecification: { '@type': 'PriceSpecification', priceCurrency: 'EUR', minPrice: BASE_PRICE, description: priceAnswer },
    },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: t('menus.eyebrow'),
      itemListElement: MENUS.map((menu) => ({
        '@type': 'Offer',
        url: `${pageUrl}#menus`,
        itemOffered: {
          '@type': 'Service',
          name: t(`menus.items.${menu}.name`),
          description: COURSES.map((course) => t(`menus.items.${menu}.${course}`)).join(', '),
        },
      })),
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }} />

      {/* ─── Hero ─────────────────────────────────────────────────────────── */}
      <section className={styles.hero}>
        <div className={`container ${styles.heroGrid}`}>
          <div className={styles.heroCopy}>
            <Breadcrumbs
              locale={locale}
              ariaLabel={tNav('breadcrumb')}
              align="responsive"
              className={styles.breadcrumbs}
              trail={[
                { name: tNav('home'), path: '/' },
                { name: tNav('atHome'), path: '/at-home' },
              ]}
            />
            <h1 className={styles.heroTitle}>
              <span className={styles.heroLine}>{t('hero.titleYours')}</span>{' '}
              <span className={`${styles.heroLine} ${styles.mark}`}>{t('hero.titleOurs')}</span>
            </h1>
            <p className={styles.heroSub}>{t('hero.sub')}</p>
            <div className={styles.actions}>
              <Button href={`#${FORM_ID}`} size="md">
                {t('hero.book')} <ArrowRight size={18} />
              </Button>
              <Button href="#evening" variant="outline" size="md">{t('hero.how')}</Button>
            </div>
            <ul className={styles.pills}>
              <li>{t('hero.facts.duration')}</li>
              <li>{t('hero.facts.language')}</li>
            </ul>
          </div>
          <div className={styles.heroVisual}>
            <div className={styles.heroPhoto}>
              <Image
                src={photo(PHOTOS.hero, 960, 1200)}
                alt={t('hero.photoAlt')}
                fill
                priority
                sizes="(min-width: 1024px) 40vw, 100vw"
                className={styles.cover}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ─── The chef's bag vs. yours: the long list against the short one ── */}
      {/* A photograph beside a plain packing list: the chef's long column, then yours in one line */}
      <section className={`${styles.section} ${styles.alt}`} aria-labelledby="bag-title">
        <div className={`container ${styles.bagGrid}`}>
          <div className={styles.bagPhoto}>
            <Image src={photo(PHOTOS.wok, 900, 1100)} alt={t('bag.photoAlt')} fill sizes="(min-width: 1024px) 42vw, 100vw" className={styles.cover} />
          </div>
          <div className={styles.bagCopy}>
            <p className={styles.eyebrow}>{t('bag.eyebrow')}</p>
            <h2 id="bag-title" className={styles.title}>{t.rich('bag.title', { mark })}</h2>

            <h3 className={styles.bagListTitle}>{t('bag.ours.title')}</h3>
            <ul className={styles.bagList}>
              {WE_BRING.map((item) => (
                <li key={item}>
                  <Check size={18} className={styles.bagTick} />
                  <strong>{t(`bag.ours.items.${item}.name`)}</strong>
                  <span>{t(`bag.ours.items.${item}.text`)}</span>
                </li>
              ))}
            </ul>

            {/* Yours: one white card, three equal cells, so the short list reads as the whole of it */}
            <div className={styles.bagYours}>
              <div className={styles.bagYoursHead}>
                <h3 className={styles.bagYoursTitle}>{t('bag.yours.title')}</h3>
                <p className={styles.bagFoot}>{t('bag.yours.foot')}</p>
              </div>
              <ul className={styles.bagYoursList}>
                {YOU_BRING.map((item) => (
                  <li key={item}>{t(`bag.yours.items.${item}`)}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ─── The evening, on a clock ──────────────────────────────────────── */}
      <section id="evening" className={`${styles.section} ${styles.anchor}`} aria-labelledby="evening-title">
        <div className={`container ${styles.eveningGrid}`}>
          <div className={styles.eveningCopy}>
            <p className={styles.eyebrow}>{t('evening.eyebrow')}</p>
            <h2 id="evening-title" className={styles.title}>{t('evening.title')}</h2>
            <p className={styles.lede}>{t('evening.lead')}</p>
            <div className={styles.eveningPhoto}>
              <Image src={photo(PHOTOS.table, 900, 700)} alt={t('evening.photoAlt')} fill sizes="(min-width: 1024px) 40vw, 100vw" className={styles.cover} />
            </div>
          </div>
          <div>
            <Reveal as="ol" className={styles.timeline} threshold={0.3}>
              {TIMELINE.map((step, i) => (
                <li key={step} className={styles.timelineStep} style={{ '--i': i } as CSSProperties}>
                  <span className={styles.timelineTime}>{t(`evening.steps.${step}.time`)}</span>
                  <h3 className={styles.timelineTitle}>{t(`evening.steps.${step}.title`)}</h3>
                  <p className={styles.timelineText}>{t(`evening.steps.${step}.text`)}</p>
                </li>
              ))}
            </Reveal>
            {/* Under the last step, in line with the steps' text */}
            <div className={styles.eveningAction}>
              <Button href={`#${FORM_ID}`} size="md">
                {t('evening.book')} <ArrowRight size={18} />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ─── The three menus: each card books its menu in the form ─────────── */}
      <section id="menus" className={`${styles.section} ${styles.alt} ${styles.anchor}`} aria-labelledby="menus-title">
        <div className="container">
          <div className={styles.menusHead}>
            <p className={styles.eyebrow}>{t('menus.eyebrow')}</p>
            <h2 id="menus-title" className={styles.title}>{t.rich('menus.title', { mark })}</h2>
            <p className={styles.lede}>{t('menus.lead')}</p>
          </div>
          <ul className={styles.menuGrid}>
            {MENUS.map((menu) => (
              <li key={menu} className={`${styles.menuCard} ${menu === DEFAULT_MENU ? styles.menuCardFlagship : ''}`}>
                <p className={styles.menuTag}>{t(`menus.items.${menu}.tag`)}</p>
                <h3 className={styles.menuName}>{t(`menus.items.${menu}.name`)}</h3>
                <dl className={styles.menuCourses}>
                  {COURSES.map((course) => (
                    <div key={course}>
                      <dt>{t(`menus.courses.${course}`)}</dt>
                      <dd>{t(`menus.items.${menu}.${course}`)}</dd>
                    </div>
                  ))}
                </dl>
                <MenuLink
                  menu={menu}
                  href={`#${FORM_ID}`}
                  variant={menu === DEFAULT_MENU ? 'primary' : 'outline'}
                  size="md"
                  className={styles.menuBook}
                  aria-label={`${t('menus.book')}: ${t(`menus.items.${menu}.name`)}`}
                >
                  {t('menus.book')} <ArrowRight size={18} />
                </MenuLink>
              </li>
            ))}
          </ul>
        </div>
      </section>


      {/* ─── Booking: the dark band, the copy beside the form stays in view ── */}
      <section id={FORM_ID} className={`${styles.bookingSection} ${styles.anchor}`} aria-labelledby="book-title">
        <div className="container">
          <div className={styles.bookingCard}>
            <div className={styles.bookingCopy}>
              <p className={styles.bookingEyebrow}>{t('booking.eyebrow')}</p>
              <h2 id="book-title" className={styles.bookingTitle}>{t.rich('booking.title', { mark })}</h2>
              <p className={styles.bookingLede}>{t('booking.lead')}</p>
              <ol className={styles.nextSteps}>
                {(['send', 'confirm', 'cook'] as const).map((step, i) => (
                  <li key={step}>
                    <span className={styles.nextStepNumber} aria-hidden="true">{i + 1}</span>
                    {t(`booking.next.${step}`)}
                  </li>
                ))}
              </ol>
              <ul className={styles.contacts}>
                <li>
                  <Mail size={18} />
                  <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                </li>
                <li>
                  <Phone size={18} />
                  <a href={`tel:${CONTACT_PHONE.replace(/\s/g, '')}`}>{CONTACT_PHONE}</a>
                </li>
              </ul>
            </div>
            <AtHomeBookingForm lastDate={dates.last} closedDates={dates.closed} limitedDates={dates.limited} />
          </div>
        </div>
      </section>

      {/* ─── Occasions: after the form, so nothing sits between the menus and booking ── */}
      <section className={`${styles.section} ${styles.occasions}`} aria-labelledby="occasions-title">
        <div className="container">
          <div className={styles.occasionsHead}>
            <p className={styles.eyebrow}>{t('occasions.eyebrow')}</p>
            <h2 id="occasions-title" className={styles.title}>{t.rich('occasions.title', { mark })}</h2>
            <p className={styles.lede}>{t('occasions.lead')}</p>
          </div>
        </div>
        <ul className={styles.occasionNotes}>
          {OCCASIONS.map((occasion) => (
            <li key={occasion} className={styles.occasionNote}>
              <h3 className={styles.occasionName}>{t(`occasions.items.${occasion}.name`)}</h3>
              <p className={styles.occasionText}>{t(`occasions.items.${occasion}.text`)}</p>
            </li>
          ))}
        </ul>
        <div className={`container ${styles.occasionsAction}`}>
          <Button href={`#${FORM_ID}`} size="md">
            {t('occasions.book')} <ArrowRight size={18} />
          </Button>
        </div>
      </section>

      {/* ─── Questions ────────────────────────────────────────────────────── */}
      <div className={styles.faqFrame}>
        <CourseFAQ
          heading={{ eyebrow: t('faq.eyebrow'), title: t('faq.title'), accent: t('faq.accent') }}
          items={QUESTIONS.map((key) => ({
            q: t(`faq.items.${key}.q`),
            a: key === 'price' ? priceAnswer : t(`faq.items.${key}.a`, { min: MIN_GUESTS }),
          }))}
        />
      </div>
    </>
  );
}
