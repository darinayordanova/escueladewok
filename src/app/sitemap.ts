import type { MetadataRoute } from 'next';

import { coursePath } from '@/lib/courses/coursePath';
import { sanityClient } from '@/lib/sanity/client';
import { sitemapQuery } from '@/lib/sanity/queries';
import { localePath, SITE_URL } from '@/lib/seo';

const LOCALES = ['en', 'es'] as const;

interface SitemapData {
  courses: { slug: string; slugEs: string | null; _updatedAt: string }[] | null;
  homepage: string | null;
  about: string | null;
  contact: string | null;
}

/**
 * Where a static page's <lastmod> comes from: a Sanity document's last edit, or the latest
 * course edit for pages that list courses. Pages whose content lives in code have no
 * reliable date, so they leave <lastmod> out rather than claim "changed today" on every crawl.
 */
type LastModSource = 'homepage' | 'about' | 'contact' | 'courses';

/** Static pages (path without locale prefix). */
const STATIC_PAGES: {
  path: string;
  priority: number;
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  lastMod?: LastModSource;
}[] = [
  { path: '',            priority: 1.0, changeFrequency: 'weekly',  lastMod: 'homepage' },
  { path: '/courses',    priority: 0.9, changeFrequency: 'daily',   lastMod: 'courses'  },
  { path: '/calendar',   priority: 0.8, changeFrequency: 'daily',   lastMod: 'courses'  },
  { path: '/corporate',  priority: 0.8, changeFrequency: 'weekly'  },
  { path: '/at-home',    priority: 0.8, changeFrequency: 'monthly' },
  { path: '/vouchers',   priority: 0.8, changeFrequency: 'monthly' },
  { path: '/christmas',  priority: 0.7, changeFrequency: 'weekly'  },
  { path: '/valentines', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/about',      priority: 0.7, changeFrequency: 'monthly', lastMod: 'about'    },
  { path: '/faq',        priority: 0.6, changeFrequency: 'monthly' },
  { path: '/contact',    priority: 0.6, changeFrequency: 'monthly', lastMod: 'contact'  },
];

/** Each URL lists its English and Spanish versions, so search engines pair them (hreflang). */
const alternates = (path: string | Record<(typeof LOCALES)[number], string>) => {
  const pathIn = (locale: (typeof LOCALES)[number]) => (typeof path === 'string' ? path : path[locale]);
  return {
    languages: {
      ...Object.fromEntries(LOCALES.map((locale) => [locale, `${SITE_URL}${localePath(locale, pathIn(locale))}`])),
      'x-default': `${SITE_URL}${localePath('es', pathIn('es'))}`,
    },
  };
};

const toDate = (iso: string | null | undefined) => (iso ? new Date(iso) : undefined);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await sanityClient.fetch<SitemapData>(sitemapQuery);
  const courses = data?.courses ?? [];

  const latestCourseEdit = courses.reduce<string | null>(
    (latest, c) => (!latest || c._updatedAt > latest ? c._updatedAt : latest),
    null,
  );
  const lastModFor: Record<LastModSource, Date | undefined> = {
    homepage: toDate(data?.homepage),
    about: toDate(data?.about),
    contact: toDate(data?.contact),
    courses: toDate(latestCourseEdit),
  };

  const staticEntries: MetadataRoute.Sitemap = STATIC_PAGES.flatMap(({ path, priority, changeFrequency, lastMod }) =>
    LOCALES.map((locale) => ({
      url: `${SITE_URL}${localePath(locale, path)}`,
      priority,
      changeFrequency,
      ...(lastMod && lastModFor[lastMod] && { lastModified: lastModFor[lastMod] }),
      alternates: alternates(path),
    })),
  );

  const courseEntries: MetadataRoute.Sitemap = courses.flatMap(({ slug, slugEs, _updatedAt }) => {
    const course = { slug: { current: slug }, slugEs: slugEs ? { current: slugEs } : undefined };
    const paths = { en: coursePath(course, 'en'), es: coursePath(course, 'es') };
    return LOCALES.map((locale) => ({
      url: `${SITE_URL}${localePath(locale, paths[locale])}`,
      priority: 0.9,
      changeFrequency: 'weekly' as const,
      lastModified: new Date(_updatedAt),
      alternates: alternates(paths),
    }));
  });

  return [...staticEntries, ...courseEntries];
}
