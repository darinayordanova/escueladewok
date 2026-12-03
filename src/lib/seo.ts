import type { Metadata } from 'next';

import { localizePath } from '@/i18n/localizedPaths';

/**
 * Shared SEO helpers.
 * NEXT_PUBLIC_SITE_URL must be set in your environment (https://woklab.es), and must be the host
 * Vercel serves without redirecting — the other host (www) should 301/308 to it, never the reverse.
 * This is also used as `metadataBase` (see src/app/layout.tsx) — every other
 * URL-based metadata field (canonical, og:url, hreflang) should be built as a
 * path relative to it rather than concatenating SITE_URL again, so the host
 * can never drift out of sync.
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://woklab.es';

export const SITE_NAME = 'Wok Lab';

/** Absolute URL to the default share image: the logo on red, the same in both languages. */
export const DEFAULT_OG_IMAGE = `${SITE_URL}/images/og/default.jpg`;

/**
 * A page's designed share image in the visitor's language: public/images/og/<name>-<en|es>.jpg,
 * 1200 × 630. Pages without their own use DEFAULT_OG_IMAGE.
 */
export const pageOgImage = (name: string, locale: string) => `${SITE_URL}/images/og/${name}-${locale === 'es' ? 'es' : 'en'}.jpg`;

/** Map Next.js locale codes to BCP-47 / Open Graph locale strings. */
export const OG_LOCALE: Record<string, string> = {
  en: 'en_US',
  es: 'es_ES',
};

/**
 * A page's app route: the same in every language ('/courses'), or one per language
 * when a slug comes from content ({ en: '/courses/wok-basics', es: '/courses/wok-basico' }).
 */
export type PagePath = string | Record<'en' | 'es', string>;

const pathIn = (path: PagePath, locale: string) =>
  typeof path === 'string' ? path : path[locale as 'en' | 'es'] ?? path.en;

/**
 * Build the canonical + hreflang alternates for a page. URLs are returned relative
 * to `metadataBase` so Next.js resolves them against SITE_URL — never build these by hand with SITE_URL.
 *
 * @param locale - Current locale, e.g. 'en' or 'es'
 * @param path - Path without locale prefix, e.g. '/courses' or '/courses/wok-basics', or one per locale
 */
export function buildAlternates(locale: string, path: PagePath) {
  return {
    canonical: localePath(locale, pathIn(path, locale)),
    languages: {
      en: localePath('en', pathIn(path, 'en')),
      es: localePath('es', pathIn(path, 'es')),
      // Spanish is the default locale: "/" sends visitors without a language preference there
      'x-default': localePath('es', pathIn(path, 'es')),
    } as Record<string, string>,
  };
}

/** Build a relative OG/canonical-style path for a locale, e.g. '/en/courses' or '/es/navidad'. */
export function localePath(locale: string, path: string) {
  return `/${locale}${localizePath(path, locale)}`;
}

export interface BreadcrumbEntry {
  name: string;
  /** Path without locale prefix, e.g. '/courses'. */
  path: string;
}

/** BreadcrumbList JSON-LD for a trail of pages, home first. */
export function buildBreadcrumbJsonLd(locale: string, trail: BreadcrumbEntry[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((entry, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: entry.name,
      item: `${SITE_URL}${localePath(locale, entry.path === '/' ? '' : entry.path)}`,
    })),
  };
}

/** The studio's physical address — shared across LocalBusiness, Course and Event JSON-LD. */
export const STUDIO_ADDRESS = {
  '@type': 'PostalAddress',
  streetAddress: 'C. del Conde Duque, 10',
  addressLocality: 'Madrid',
  postalCode: '28015',
  addressCountry: 'ES',
} as const;

/** The LocalBusiness node's @id (src/app/[locale]/layout.tsx): Course and Event JSON-LD point to it. */
export const LOCAL_BUSINESS_ID = `${SITE_URL}/#localbusiness`;

export const STUDIO_GEO = {
  '@type': 'GeoCoordinates',
  latitude: 40.4241,
  longitude: -3.7137,
} as const;

export interface ClassEventInput {
  name: string;
  description?: string;
  /** Absolute image URL. */
  image: string;
  /** Absolute URL of the page where this session can be booked. */
  url: string;
  /** ISO 8601 with offset, e.g. from toMadridISOString. */
  startDate: string;
  endDate: string;
  price: number;
  currency: string;
  spotsLeft: number;
  instructor?: string;
}

/**
 * Event JSON-LD for one session of a class, the markup Google reads for event
 * listings in Search (https://developers.google.com/search/docs/appearance/structured-data/event).
 */
export function buildClassEventJsonLd(e: ClassEventInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: e.name,
    ...(e.description && { description: e.description }),
    image: [e.image],
    url: e.url,
    startDate: e.startDate,
    endDate: e.endDate,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location: {
      '@type': 'Place',
      name: SITE_NAME,
      address: STUDIO_ADDRESS,
      geo: STUDIO_GEO,
    },
    organizer: {
      '@type': 'Organization',
      '@id': LOCAL_BUSINESS_ID,
      name: SITE_NAME,
      url: SITE_URL,
    },
    ...(e.instructor && { performer: { '@type': 'Person', name: e.instructor } }),
    offers: {
      '@type': 'Offer',
      url: e.url,
      price: e.price.toString(),
      priceCurrency: e.currency || 'EUR',
      availability: e.spotsLeft > 0 ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
    },
  };
}

/** Opens the "write a review" box on the studio's Google profile (from Google Business Profile → "Ask for reviews"). */
export const GOOGLE_REVIEW_URL = 'https://g.page/r/CY8vTG6iyNIUEAE/review';

/** Social profile URLs for the LocalBusiness `sameAs` property. */
export const SOCIAL_LINKS = [
  'https://www.instagram.com/woklab.es',
  'https://www.facebook.com/profile.php?id=61573209041792',
];

/**
 * Shortens text to a meta description search results show in full (~155 characters),
 * cutting at a word boundary and ending with an ellipsis.
 */
export function toMetaDescription(text: string | undefined, max = 155): string | undefined {
  const clean = text?.replace(/\s+/g, ' ').trim();
  if (!clean) return undefined;
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–—-]+$/, '')}…`;
}

interface PageMetadataOptions {
  /** Current locale, e.g. 'en' or 'es'. */
  locale: string;
  /** Path without locale prefix, e.g. '/courses' or '/courses/wok-basics', or one per locale. Use '' for the homepage. */
  path: PagePath;
  title?: string;
  description?: string;
  /** Absolute image URL. Defaults to the site's default share image. */
  image?: string;
  /** Alt text for the OG image. Defaults to `title`. */
  imageAlt?: string;
  type?: 'website' | 'article';
}

/**
 * Build the full page Metadata (title, canonical/hreflang alternates, OG, Twitter)
 * shared by every route. Covers the common case; pages with extra needs (JSON-LD,
 * per-instance overrides) can still spread/extend the result.
 *
 * `title` always gets " | Wok Lab" appended — for both the <title> tag and
 * og:title/twitter:title, so they stay identical — and bypasses the root layout's
 * title template (via `title.absolute`) so the brand is never appended twice.
 * Pass a bare page title (no brand name baked in) as `title`.
 */
export function buildPageMetadata({
  locale,
  path,
  title,
  description,
  image = DEFAULT_OG_IMAGE,
  imageAlt = title,
  type = 'website',
}: PageMetadataOptions): Metadata {
  const fullTitle = title ? `${title} | ${SITE_NAME}` : SITE_NAME;

  return {
    title: { absolute: fullTitle },
    description,
    alternates: buildAlternates(locale, path),
    openGraph: {
      title: fullTitle,
      description,
      url: localePath(locale, pathIn(path, locale)),
      locale: OG_LOCALE[locale] ?? 'en_US',
      type,
      images: [{ url: image, width: 1200, height: 630, alt: imageAlt ?? SITE_NAME }],
    },
    twitter: {
      card: 'summary_large_image',
      images: [image],
    },
  };
}
