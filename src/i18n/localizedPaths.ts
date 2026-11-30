/**
 * Pages whose public URL differs by language. The key is the app route (its folder under
 * src/app/[locale]); a locale listed here gets its own slug, the rest keep the key.
 * next.config.ts serves each slug from its route and redirects the route's URL to the slug.
 */
export const LOCALIZED_PATHS: Record<string, Partial<Record<string, string>>> = {
  '/christmas': { es: '/navidad' },
};

/** Splits '/christmas?amount=x#make' into the path and what follows it. */
function split(href: string): [string, string] {
  const i = href.search(/[?#]/);
  return i < 0 ? [href, ''] : [href.slice(0, i), href.slice(i)];
}

/** The public path in a locale: '/christmas?amount=x' → '/navidad?amount=x' in Spanish. */
export function localizePath(href: string, locale: string): string {
  const [path, rest] = split(href);
  return (LOCALIZED_PATHS[path]?.[locale] ?? path) + rest;
}

/** The app route for a public path in a locale: '/navidad' → '/christmas' in Spanish. */
export function routePath(href: string, locale: string): string {
  const [path, rest] = split(href);
  const route = Object.keys(LOCALIZED_PATHS).find((key) => LOCALIZED_PATHS[key][locale] === path);
  return (route ?? path) + rest;
}
