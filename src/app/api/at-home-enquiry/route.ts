import { after, NextResponse } from 'next/server';
import { Resend } from 'resend';

import { coverage } from '@/components/sections/AtHomeLanding/coverage';
import {
  DEFAULT_MENU,
  DIETS,
  MENUS,
  MIN_GUESTS,
  PHOTO_MAX_BYTES,
  PHOTOS_MAX,
} from '@/components/sections/AtHomeLanding/options';
import { estimate, EXTRA_GUEST_PRICE } from '@/components/sections/AtHomeLanding/pricing';
import en from '@/i18n/messages/en.json';
import { escapeHtml } from '@/lib/email/layout';
import { postCorporateEnquiryToSlack } from '@/lib/slack/corporateEnquiry';

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM_EMAIL = process.env.EMAIL_FROM ?? 'noreply@woklab.es';
const CONTACT_EMAIL = process.env.CONTACT_EMAIL ?? process.env.EMAIL_FROM ?? 'info@woklab.es';

/** The answers the at-home page's booking form sends as JSON, in the "data" part */
interface BookingBody {
  /** Preferred days, YYYY-MM-DD */
  dates?: unknown;
  /** One of MENUS */
  menu?: unknown;
  /** A dish they'd like to learn instead of one on the menu */
  swap?: unknown;
  guests?: unknown;
  /** Spanish postcode: the server works out the M-40 from it */
  postcode?: unknown;
  diets?: unknown;
  notes?: unknown;
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  locale?: unknown;
  /** Honeypot: people never see it, bots fill it in */
  website?: unknown;
}

// The email to the team is in English: it uses the page's English words for each choice
const form = en.atHomePage.booking.form;
const menus = en.atHomePage.menus.items;
const COVERAGE_TEXT = {
  inside: 'Inside the M-40',
  confirm: 'Not on our inside-the-M-40 list: confirm we can go before booking',
} as const;

const clean = (value: unknown, max = 500) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const isoDate = (value: unknown) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '');
/** "2026-04-14" → "Tue 14 Apr 2026" */
const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
/** Only the keys the form offers, once each, in the form's order */
const known = <T extends string>(all: readonly T[], keys: unknown): T[] =>
  Array.isArray(keys) ? all.filter((key) => keys.includes(key)) : [];

export async function POST(request: Request) {
  // Multipart: "data" holds the answers as JSON, "photos" the kitchen photos (shrunk in the browser)
  let body: BookingBody;
  let files: File[];
  try {
    const parts = await request.formData();
    body = JSON.parse(String(parts.get('data') ?? ''));
    files = parts.getAll('photos').filter((part): part is File => part instanceof File);
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (body.website) return NextResponse.json({ success: true });

  const name = clean(body.name, 120);
  const email = clean(body.email, 254);
  const phone = clean(body.phone, 40);
  const postcode = clean(body.postcode, 10).replace(/\s/g, '');
  const zone = coverage(postcode);
  // Up to 20 distinct days, in order
  const dates = Array.isArray(body.dates) ? [...new Set(body.dates.map(isoDate).filter(Boolean))].sort().slice(0, 20) : [];

  if (!name || !email || !zone || !dates.length) {
    return NextResponse.json({ error: 'Name, email, a postcode and a date are required' }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
  }
  if (phone.replace(/\D/g, '').length < 6) {
    return NextResponse.json({ error: 'Phone is required' }, { status: 400 });
  }
  // Kitchen photos are optional
  if (files.length > PHOTOS_MAX) {
    return NextResponse.json({ error: `Send at most ${PHOTOS_MAX} kitchen photos` }, { status: 400 });
  }
  if (files.some((file) => !file.type.startsWith('image/') || file.size > PHOTO_MAX_BYTES)) {
    return NextResponse.json({ error: 'Photos must be images under the size limit' }, { status: 400 });
  }

  const guestCount = Number(body.guests);
  const guests = Number.isInteger(guestCount) ? Math.max(guestCount, MIN_GUESTS) : null;
  const diets = known(DIETS, body.diets);
  const notes = clean(body.notes, 3000);
  const [menu = DEFAULT_MENU] = known(MENUS, [body.menu]);
  const swap = clean(body.swap, 200);

  // The price the visitor saw, worked out again here from the same rules
  const quote = guests ? estimate(guests) : null;
  const euros = (amount: number) => `€${amount.toLocaleString('en-GB')}`;
  const priceText = quote
    ? `${euros(quote.total)}${quote.extraGuests ? ` (${euros(quote.base)} minimum + ${quote.extraGuests} extra × ${euros(EXTRA_GUEST_PRICE)})` : ' (minimum)'}`
    : '';

  const rows: [string, string][] = [
    ['Preferred dates', dates.map(longDate).join(', ')],
    ['Menu', menus[menu].name],
    ['Wants to learn (swap in for a dish)', swap],
    ['Guests', guests ? String(guests) : ''],
    ['Postcode', postcode],
    ['M-40', COVERAGE_TEXT[zone]],
    ['Price shown', priceText],
    ['Diets', diets.map((d) => form.dietOptions[d]).join(', ')],
    ['Kitchen photos', files.length ? `${files.length}, attached to the email` : 'None sent: ask for some if needed'],
    ['Name', name],
    ['Email', email],
    ['Phone', phone],
    ['Page language', body.locale === 'es' ? 'Spanish' : body.locale === 'en' ? 'English' : ''],
  ];
  const filled = rows.filter(([, value]) => value);
  const subject = `At-home class: ${name}${guests ? ` (${guests} ${guests === 1 ? 'guest' : 'guests'})` : ''}${zone === 'inside' ? '' : ' · check M-40'}`;

  // After the response: the team's Slack channel gets it too. A failure there never reaches the visitor.
  after(async () => {
    try {
      await postCorporateEnquiryToSlack({ title: subject, rows: filled, message: notes, email, draft: null });
    } catch (err) {
      console.error('[/api/at-home-enquiry] Slack post failed', err);
    }
  });

  const rowsHtml = filled
    .map(([label, value]) => {
      const cell = label === 'Email' ? `<a href="mailto:${escapeHtml(value)}">${escapeHtml(value)}</a>` : escapeHtml(value);
      return `<tr><td style="padding:8px 0;font-weight:600;width:170px;vertical-align:top">${label}</td><td style="padding:8px 0">${cell}</td></tr>`;
    })
    .join('');

  const attachments = await Promise.all(
    // Empty when they sent none
    files.map(async (file, i) => ({ filename: `kitchen-${i + 1}.jpg`, content: Buffer.from(await file.arrayBuffer()) })),
  );

  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: CONTACT_EMAIL,
    replyTo: email,
    subject,
    attachments,
    html: `<!DOCTYPE html>
<html>
  <body style="font-family:sans-serif;color:#1a1a1a;padding:24px;">
    <h2 style="color:#860A15;">At-home class request</h2>
    <table style="width:100%;border-collapse:collapse;">${rowsHtml}</table>
    ${notes ? `<hr style="margin:16px 0;border:none;border-top:1px solid #e0e0e0"/><p style="margin:0 0 4px;font-weight:600">Allergies and notes</p><p style="white-space:pre-wrap;line-height:1.6;margin:0">${escapeHtml(notes)}</p>` : ''}
    <p style="color:#7A5C5C;font-size:13px">Reply to this email to answer ${escapeHtml(name)} directly.</p>
  </body>
</html>`,
  });

  if (error) {
    console.error('[/api/at-home-enquiry]', error.message);
    return NextResponse.json({ error: 'Failed to send request' }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}