/* eslint-disable no-console */
// One booking = one entry. Bookings used to be saved as one entry per person: this merges the
// entries of one checkout (same Stripe session and status, in the same class) into one entry
// with `guests` = how many there were, and gives every other entry `guests: 1`.
//
// Run AFTER deploying the code that reads `guests` (it counts both shapes correctly; the old
// code would count a merged booking as one person).
//
//   node --env-file=.env.local scripts/merge-booking-guests.mjs           (dry run: shows the changes)
//   node --env-file=.env.local scripts/merge-booking-guests.mjs --apply   (writes them)

import { createRequire } from 'node:module';

const require = createRequire(`${process.cwd()}/package.json`);
const { createClient } = require('next-sanity');

// Print only the message: a client error object holds the request, token included
process.on('unhandledRejection', (err) => {
  console.error('Failed:', err?.statusCode ?? '', err?.message ?? String(err));
  process.exit(1);
});

const apply = process.argv.includes('--apply');
const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET ?? 'production',
  apiVersion: '2025-01-01',
  useCdn: false,
  token: process.env.SANITY_WRITE_TOKEN,
  perspective: 'raw',
});

const sessions = await client.fetch(
  `*[_type == "courseSession" && !(_id in path("drafts.**")) && count(attendees[!defined(guests)]) > 0] | order(date asc) { _id, _rev, courseTitle, date, startTime, attendees }`,
);
const drafts = await client.fetch(`*[_type == "courseSession" && _id in path("drafts.**")]._id`);
if (drafts.length) {
  console.error(`Unpublished changes on ${drafts.length} class(es): publish or discard them in the Studio first.`);
  process.exit(1);
}

let merged = 0;
for (const s of sessions) {
  const groups = new Map();
  for (const a of s.attendees ?? []) {
    if (a.guests != null) continue;
    // Entries without a Stripe session (added by hand) are separate bookings
    const id = a.stripeSessionId ? `${a.stripeSessionId}|${a.status}` : a._key;
    groups.set(id, [...(groups.get(id) ?? []), a]);
  }

  const set = {};
  const unset = [];
  const lines = [];
  for (const rows of groups.values()) {
    const [keep, ...rest] = rows;
    set[`attendees[_key == "${keep._key}"].guests`] = rows.length;
    unset.push(...rest.map((a) => `attendees[_key == "${a._key}"]`));
    // Entries of one checkout share one reminder email: keeping the first entry keeps it
    const emails = new Set(rows.map((a) => a.preClassEmailId).filter(Boolean));
    if (emails.size > 1) console.warn(`  ! ${keep.customerName}: entries hold different reminder emails`, [...emails]);
    lines.push(`    ${keep.customerName || '(no name)'} · ${keep.status} · ${rows.length} ${rows.length === 1 ? 'entry' : `entries → 1 booking of ${rows.length}`}`);
    if (rest.length) merged++;
  }

  console.log(`${s.date} ${s.startTime} ${s.courseTitle}`);
  console.log(lines.join('\n'));
  if (apply) {
    let p = client.patch(s._id).ifRevisionId(s._rev).set(set);
    if (unset.length) p = p.unset(unset);
    await p.commit();
  }
}

console.log(`\n${sessions.length} class(es), ${merged} booking(s) merged.${apply ? ' Applied.' : ' Dry run: nothing written (add --apply).'}`);
