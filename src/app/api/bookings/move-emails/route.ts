import { NextResponse } from 'next/server';

import { sendPendingMoveEmails } from '@/lib/bookings/moveEmails';

/**
 * Called by the Studio's Move booking dialog right after a move, so the guest is emailed
 * straight away. No secret needed: it only sends emails already queued in Sanity (marking a
 * booking `moveEmailPending` takes write access), each once (sendPendingMoveEmails claims it
 * first). The course-session webhook and the daily cron send anything this misses.
 */
export async function POST() {
  try {
    const result = await sendPendingMoveEmails();
    return NextResponse.json(result, { status: result.failed ? 502 : 200 });
  } catch (err) {
    console.error('[/api/bookings/move-emails]', err instanceof Error ? err.message : err);
    return NextResponse.json({ sent: 0, failed: 1 }, { status: 500 });
  }
}
