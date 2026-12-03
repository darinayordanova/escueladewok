import path from 'path';

import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

import { LOCALIZED_PATHS } from './src/i18n/localizedPaths';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** Every (language, route, slug) with its own slug, e.g. ('es', '/courses', '/cursos'). */
const localizedEntries = Object.entries(LOCALIZED_PATHS).flatMap(([route, slugs]) =>
  Object.entries(slugs).flatMap(([locale, slug]) => (slug ? [{ locale, route, slug }] : [])),
);

const securityHeaders = [
  { key: 'X-Content-Type-Options',    value: 'nosniff' },
  { key: 'X-Frame-Options',           value: 'SAMEORIGIN' },
  { key: 'X-XSS-Protection',          value: '1; mode=block' },
  { key: 'Referrer-Policy',           value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy',        value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  // The voucher PDF reads its fonts and illustrations from disk, so ship them with the routes that build it
  outputFileTracingIncludes: {
    '/api/webhooks/stripe': ['./public/fonts/**/*', './public/images/vouchers/**/*'],
    '/api/dev/voucher-pdf': ['./public/fonts/**/*', './public/images/vouchers/**/*'],
  },
  sassOptions: {
    includePaths: [path.resolve('src/styles')],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
      },
    ],
  },
  async redirects() {
    return [
      // A route's own URL in a language with its own slug moves there for good: /es/courses/x → /es/cursos/x
      ...localizedEntries.flatMap(({ locale, route, slug }) => [
        { source: `/${locale}${route}`, destination: `/${locale}${slug}`, permanent: true },
        { source: `/${locale}${route}/:rest*`, destination: `/${locale}${slug}/:rest*`, permanent: true },
      ]),
      // A slug typed in the wrong language (/en/navidad) goes to that language's page
      ...localizedEntries.flatMap(({ locale, route, slug }) =>
        ['en', 'es']
          .filter((other) => other !== locale && LOCALIZED_PATHS[route][other] !== slug)
          .map((other) => ({ source: `/${other}${slug}`, destination: `/${other}${LOCALIZED_PATHS[route][other] ?? route}`, permanent: false })),
      ),
      // Instagram bio link for the Christmas gift cards
      {
        source: '/regalo',
        destination: '/es/navidad?utm_source=instagram&utm_medium=bio&utm_campaign=xmas-giftcards',
        statusCode: 302,
      },
    ];
  },
  async rewrites() {
    return {
      // Localised slugs (src/i18n/localizedPaths.ts): the address stays, the route renders it.
      // beforeFiles runs after the next-intl middleware, which leaves /es/… paths as they are.
      beforeFiles: localizedEntries.flatMap(({ locale, route, slug }) => [
        { source: `/${locale}${slug}`, destination: `/${locale}${route}` },
        { source: `/${locale}${slug}/:rest*`, destination: `/${locale}${route}/:rest*` },
      ]),
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      // Security headers on every response
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      // No-cache only for API routes and Sanity studio
      {
        source: '/api/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
      {
        source: '/studio/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
