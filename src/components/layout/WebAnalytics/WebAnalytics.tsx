'use client';

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

import { publicUrl } from '@/lib/analytics/publicUrl';

import ClickTracker from './ClickTracker';

/**
 * Vercel Web Analytics and Speed Insights: page views, click events and performance, counted
 * without cookies or personal data, so they run for every visitor, regardless of the cookie choice.
 * Private query values (Stripe session id, newsletter token) are stripped first.
 */
function stripPrivateParams<T extends { url: string }>(event: T): T {
  return { ...event, url: publicUrl(event.url) };
}

export default function WebAnalytics() {
  return (
    <>
      <Analytics beforeSend={stripPrivateParams<BeforeSendEvent>} />
      <SpeedInsights beforeSend={stripPrivateParams} />
      <ClickTracker />
    </>
  );
}
