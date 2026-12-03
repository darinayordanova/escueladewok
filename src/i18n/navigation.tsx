import { useLocale } from 'next-intl';
import { createNavigation } from 'next-intl/navigation';
import type { ComponentProps } from 'react';

import { localizePath, routePath } from './localizedPaths';
import { routing } from './routing';

const nav = createNavigation(routing);

export const { redirect, useRouter } = nav;

type IntlLinkProps = ComponentProps<typeof nav.Link>;

/**
 * next-intl's Link, writing each href with the page's slug in the target language
 * (src/i18n/localizedPaths.ts): href="/courses/x" renders /es/cursos/x in Spanish.
 * Pass app routes ('/courses', '/christmas') as hrefs, never the translated slugs.
 */
export function Link({ href, locale, ...props }: IntlLinkProps) {
  const current = useLocale();
  const target = locale || current;
  const localized =
    typeof href === 'string'
      ? localizePath(href, target)
      : href.pathname
        ? { ...href, pathname: localizePath(href.pathname, target) }
        : href;
  return <nav.Link href={localized} locale={locale} {...props} />;
}

/** The current page's app route, without the locale: '/courses/x' on /es/cursos/x. */
export function usePathname() {
  return routePath(nav.usePathname(), useLocale());
}
