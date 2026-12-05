import { NextResponse } from 'next/server';

import { syncCalendar } from '@/lib/googleCalendar/sync';

/**
 * Called by the Studio after a course is published, unpublished or deleted (dates added or
 * removed), so the bookings calendar follows straight away instead of with the daily sync.
 * No secret needed: the sync only copies what Sanity holds into the calendar, and running it
 * again changes nothing. Calls close together share one run.
 */
let running: Promise<unknown> | null = null;
let lastRun = 0;

export async function POST() {
  if (running) return NextResponse.json(await running);
  if (Date.now() - lastRun < 5_000) return NextResponse.json({ skipped: 'just synced' });

  running = syncCalendar()
    .catch((err) => {
      console.error('[/api/calendar/sync]', err instanceof Error ? err.message : err);
      return { failed: 1 };
    })
    .finally(() => {
      running = null;
      lastRun = Date.now();
    });
  return NextResponse.json(await running);
}
