/**
 * Pages whose public URL differs by language. The key is the app route (its folder under
 * src/app/[locale]); a locale listed here gets its own slug, the rest keep the key.
 * A key also covers the pages below it: '/courses/wok-basics' is '/cursos/wok-basics' in Spanish.
 *
 * next.config.ts serves each slug from its route and permanently redirects the route's URL
 * to the slug; the Link from '@/i18n/navigation' writes every href with the slug.
 * Changing a slug here changes a public URL: keep the old one redirecting.
 */
export const LOCALIZED_PATHS: Record<string, Partial<Record<string, string>>> = {
  '/courses':    { es: '/cursos' },
  '/calendar':   { es: '/calendario' },
  '/corporate':  { es: '/eventos-corporativos' },
  '/at-home':    { es: '/chef-a-domicilio' },
  '/vouchers':   { es: '/tarjetas-regalo' },
  '/christmas':  { es: '/navidad' },
  '/valentines': { es: '/san-valentin' },
  '/about':      { es: '/nosotros' },
  '/faq':        { es: '/preguntas-frecuentes' },
  '/contact':    { es: '/contacto' },
  '/privacy':    { es: '/privacidad' },
  '/terms':      { es: '/terminos' },
  '/thank-you':  { es: '/gracias' },
};

/** Splits '/christmas?amount=x#make' into the path and what follows it. */
function split(href: string): [string, string] {
  const i = href.search(/[?#]/);
  return i < 0 ? [href, ''] : [href.slice(0, i), href.slice(i)];
}

/** Swaps a leading path segment: ('/courses/x', '/courses', '/cursos') → '/cursos/x'; null if it doesn't start with it. */
function swapPrefix(path: string, from: string, to: string): string | null {
  if (path === from) return to;
  if (path.startsWith(`${from}/`)) return to + path.slice(from.length);
  return null;
}

/** The public path in a locale: '/christmas?amount=x' → '/navidad?amount=x' in Spanish. */
export function localizePath(href: string, locale: string): string {
  const [path, rest] = split(href);
  for (const [route, slugs] of Object.entries(LOCALIZED_PATHS)) {
    const slug = slugs[locale];
    const swapped = slug && swapPrefix(path, route, slug);
    if (swapped) return swapped + rest;
  }
  return path + rest;
}

/** The app route for a public path in a locale: '/navidad' → '/christmas' in Spanish. */
export function routePath(href: string, locale: string): string {
  const [path, rest] = split(href);
  for (const [route, slugs] of Object.entries(LOCALIZED_PATHS)) {
    const slug = slugs[locale];
    const swapped = slug && swapPrefix(path, slug, route);
    if (swapped) return swapped + rest;
  }
  return path + rest;
}
