import type { MetadataRoute } from 'next';

import { sanityClient } from '@/lib/sanity/client';
import { courseSlugParams } from '@/lib/sanity/queries';
import { localePath, SITE_URL } from '@/lib/seo';

const LOCALES = ['en', 'es'] as const;

/** Static pages (path without locale prefix). */
const STATIC_PAGES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] }[] = [
  { path: '',            priority: 1.0, changeFrequency: 'weekly'  },
  { path: '/courses',    priority: 0.9, changeFrequency: 'daily'   },
  { path: '/calendar',   priority: 0.8, changeFrequency: 'daily'   },
  { path: '/corporate',  priority: 0.8, changeFrequency: 'weekly'  },
  { path: '/vouchers',   priority: 0.8, changeFrequency: 'monthly' },
  { path: '/christmas',  priority: 0.7, changeFrequency: 'weekly'  },
  { path: '/valentines', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/about',      priority: 0.7, changeFrequency: 'monthly' },
  { path: '/faq',        priority: 0.6, changeFrequency: 'monthly' },
  { path: '/contact',    priority: 0.6, changeFrequency: 'monthly' },
];

/** Each URL lists its English and Spanish versions, so search engines pair them (hreflang). */
const alternates = (path: string) => ({
  languages: Object.fromEntries(LOCALES.map((locale) => [locale, `${SITE_URL}${localePath(locale, path)}`])),
});

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugs = await sanityClient.fetch<{ slug: string }[]>(courseSlugParams);

  const staticEntries: MetadataRoute.Sitemap = STATIC_PAGES.flatMap(({ path, priority, changeFrequency }) =>
    LOCALES.map((locale) => ({
      url: `${SITE_URL}${localePath(locale, path)}`,
      priority,
      changeFrequency,
      lastModified: new Date(),
      alternates: alternates(path),
    })),
  );

  const courseEntries: MetadataRoute.Sitemap = (slugs ?? []).flatMap(({ slug }) =>
    LOCALES.map((locale) => ({
      url: `${SITE_URL}/${locale}/courses/${slug}`,
      priority: 0.9,
      changeFrequency: 'weekly' as const,
      lastModified: new Date(),
      alternates: alternates(`/courses/${slug}`),
    })),
  );

  return [...staticEntries, ...courseEntries];
}
