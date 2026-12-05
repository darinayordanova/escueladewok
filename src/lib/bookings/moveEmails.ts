import { sendBookingMovedEmail } from '@/lib/email';
import { sanityWriteClient } from '@/lib/sanity/writeClient';
import type { Locale } from '@/types';

import { guestsOf } from './seats';

/**
 * "Your booking has moved" emails. The Studio's Move booking action can't send email (the
 * Resend key stays on the server), so it marks the moved booking `moveEmailPending` and saves
 * where it came from in `movedFrom`. This sends those emails: called by the course-session
 * webhook straight after the move, and by the daily cron in case the webhook didn't run.
 */

interface PendingMove {
  _key: string;
  guests?: number;
  customerName?: string;
  customerEmail?: string;
  locale?: Locale;
  movedFrom: { courseTitle?: string; courseSlug?: string; date: string; startTime: string; stayed?: number };
}

interface SessionWithMoves {
  _id: string;
  _rev: string;
  date: string;
  startTime: string;
  endTime?: string;
  courseTitle?: string;
  title?: { en?: string; es?: string };
  moves: PendingMove[];
}

export async function sendPendingMoveEmails() {
  const sessions = await sanityWriteClient.fetch<SessionWithMoves[]>(
    `*[_type == "courseSession" && !(_id in path("drafts.**")) && count(attendees[moveEmailPending == true]) > 0] {
      _id, _rev, date, startTime, endTime, courseTitle,
      "title": course->title,
      "moves": attendees[moveEmailPending == true] { _key, guests, customerName, customerEmail, locale, movedFrom }
    }`,
  );

  let sent = 0;
  let failed = 0;

  for (const s of sessions) {
    for (const m of s.moves) {
      const at = (field: string) => `attendees[_key == "${m._key}"].${field}`;

      // Nobody to tell (an unpaid booking moved, say): just clear the flag
      if (!m.customerEmail) {
        await sanityWriteClient.patch(s._id).unset([at('moveEmailPending')]).commit();
        continue;
      }

      // Claim it first, so the webhook firing for both classes can't send it twice
      try {
        const claimed = await sanityWriteClient
          .patch(s._id)
          .ifRevisionId(s._rev)
          .unset([at('moveEmailPending')])
          .set({ [at('moveEmailAt')]: new Date().toISOString() })
          .commit();
        s._rev = claimed._rev;
      } catch {
        continue; // changed meanwhile, or claimed by the other run: the next run picks it up if it's still pending
      }

      const locale: Locale = m.locale === 'es' ? 'es' : 'en';
      const fromTitle = await fromCourseName(m.movedFrom, locale);
      const courseName = s.title?.[locale] || s.title?.en || s.courseTitle || '';
      try {
        const result = await sendBookingMovedEmail({
          to: m.customerEmail,
          recipientName: m.customerName ?? '',
          courseName,
          courseDate: s.date,
          timeRange: s.endTime ? `${s.startTime} – ${s.endTime}` : s.startTime,
          quantity: guestsOf(m),
          from: { courseName: fromTitle || courseName, date: m.movedFrom.date, startTime: m.movedFrom.startTime },
          stayed: m.movedFrom.stayed ?? 0,
          locale,
        });
        if (result?.id) {
          const done = await sanityWriteClient.patch(s._id).set({ [at('moveEmailId')]: result.id }).commit();
          s._rev = done._rev;
        }
        sent++;
      } catch (err) {
        failed++;
        console.error(`[move email] ${s._id} ${m._key}:`, err instanceof Error ? err.message : err);
        // Put it back for the next run
        const back = await sanityWriteClient
          .patch(s._id)
          .set({ [at('moveEmailPending')]: true })
          .unset([at('moveEmailAt')])
          .commit()
          .catch(() => null);
        if (back) s._rev = back._rev;
      }
    }
  }

  return { sent, failed };
}

/** The old class's course name in the guest's language */
async function fromCourseName(from: PendingMove['movedFrom'], locale: Locale) {
  if (!from.courseSlug) return from.courseTitle ?? '';
  const title = await sanityWriteClient.fetch<{ en?: string; es?: string } | null>(
    `*[_type == "course" && slug.current == $slug][0].title`,
    { slug: from.courseSlug },
  );
  return title?.[locale] || title?.en || from.courseTitle || '';
}
