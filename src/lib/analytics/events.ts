import { track } from '@vercel/analytics';

type EventProps = Record<string, string | number | boolean | null>;

/**
 * A Vercel Web Analytics custom event (no cookies, no personal data — never pass names,
 * emails or messages). The page URL is sent with it and cleaned by WebAnalytics' beforeSend.
 */
export function trackEvent(name: string, props?: EventProps) {
  try {
    track(name, props);
  } catch {
    // Analytics must never break a click
  }
}
