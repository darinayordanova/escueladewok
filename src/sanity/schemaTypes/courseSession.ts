import { defineField, defineType } from 'sanity';

import { madridToday, sessionIcon } from '../components/SessionPreview';

export const courseSession = defineType({
  name: 'courseSession',
  title: 'Course Session',
  type: 'document',
  // Created and managed programmatically — admin can update attendee statuses
  fields: [
    // ─── Session info ────────────────────────────────────────────────────────
    defineField({
      name: 'course',
      title: 'Course',
      type: 'reference',
      to: [{ type: 'course' }],
      readOnly: true,
    }),
    defineField({
      name: 'courseTitle',
      title: 'Course',
      type: 'string',
      readOnly: true,
    }),
    defineField({
      name: 'courseSlug',
      title: 'Slug',
      type: 'string',
      readOnly: true,
    }),
    defineField({
      name: 'date',
      title: 'Date',
      type: 'date',
      readOnly: true,
    }),
    defineField({
      name: 'startTime',
      title: 'Start Time',
      type: 'string',
      readOnly: true,
    }),
    defineField({
      name: 'endTime',
      title: 'End Time',
      type: 'string',
      readOnly: true,
    }),
    // ─── Bookings ────────────────────────────────────────────────────────────
    defineField({
      name: 'attendees',
      title: 'Bookings',
      description: 'One entry per booking. To move a booking to another class, use "Move booking" in the menu below.',
      type: 'array',
      of: [
        {
          type: 'object',
          title: 'Booking',
          fields: [
            defineField({
              name: 'customerName',
              title: 'Name',
              type: 'string',
            }),
            defineField({
              name: 'guests',
              title: 'Number of people',
              description: 'How many places this booking takes',
              type: 'number',
              initialValue: 1,
              validation: (rule) => rule.required().integer().min(1),
            }),
            defineField({
              name: 'customerEmail',
              title: 'Email',
              type: 'string',
            }),
            defineField({
              name: 'customerPhone',
              title: 'Phone',
              type: 'string',
            }),
            defineField({
              name: 'dietaryRestrictions',
              title: 'Dietary Restrictions / Allergies',
              type: 'string',
            }),
            defineField({
              name: 'status',
              title: 'Status',
              type: 'string',
              options: {
                list: [
                  { title: 'Pending payment', value: 'pending' },
                  { title: 'Confirmed', value: 'confirmed' },
                  { title: 'Cancelled', value: 'cancelled' },
                ],
                layout: 'radio',
              },
              initialValue: 'pending',
            }),
            defineField({
              name: 'stripeSessionId',
              title: 'Stripe Session ID',
              type: 'string',
              readOnly: true,
            }),
            defineField({
              name: 'stripePaymentIntentId',
              title: 'Payment Reference',
              description: 'Use this in the Stripe dashboard to issue a refund',
              type: 'string',
              readOnly: true,
            }),
            defineField({
              name: 'amount',
              title: 'Price per person',
              type: 'number',
              readOnly: true,
            }),
            defineField({
              name: 'currency',
              title: 'Currency',
              type: 'string',
              readOnly: true,
            }),
            defineField({
              name: 'bookedAt',
              title: 'Booked At',
              type: 'datetime',
              readOnly: true,
            }),
            defineField({
              name: 'locale',
              title: 'Language',
              description: 'The language they booked in; their emails are sent in it',
              type: 'string',
              options: { list: [{ title: 'English', value: 'en' }, { title: 'Spanish', value: 'es' }] },
              readOnly: true,
            }),
            defineField({
              name: 'preClassEmailAt',
              title: 'Pre-class email',
              description: 'When the reminder email (allergies, directions, what to wear) is or was sent',
              type: 'datetime',
              readOnly: true,
            }),
            defineField({
              name: 'postClassEmailAt',
              title: 'Thank-you email',
              description: 'When the email with the recipes and review link is or was sent, the morning after the class',
              type: 'datetime',
              readOnly: true,
            }),
            defineField({
              name: 'movedFrom',
              title: 'Moved from',
              description: 'Set by "Move booking": the class this booking was on before',
              type: 'object',
              readOnly: true,
              fields: [
                defineField({ name: 'courseTitle', title: 'Course', type: 'string' }),
                defineField({ name: 'courseSlug', title: 'Slug', type: 'string', hidden: true }),
                defineField({ name: 'date', title: 'Date', type: 'date' }),
                defineField({ name: 'startTime', title: 'Start time', type: 'string' }),
                defineField({ name: 'stayed', title: 'People left on that class', type: 'number' }),
                defineField({ name: 'movedAt', title: 'Moved at', type: 'datetime' }),
              ],
              hidden: ({ parent }) => !(parent as { movedFrom?: unknown } | undefined)?.movedFrom,
            }),
            defineField({
              name: 'moveEmailAt',
              title: 'Booking-moved email',
              description: 'When the guest was emailed the new date',
              type: 'datetime',
              readOnly: true,
              hidden: ({ parent }) => !(parent as { movedFrom?: unknown } | undefined)?.movedFrom,
            }),
            defineField({ name: 'moveEmailPending', title: 'Booking-moved email pending', type: 'boolean', readOnly: true, hidden: true }),
            defineField({ name: 'moveEmailId', title: 'Booking-moved email ID (Resend)', type: 'string', readOnly: true, hidden: true }),
            defineField({
              name: 'postClassEmailId',
              title: 'Thank-you email ID (Resend)',
              type: 'string',
              readOnly: true,
              hidden: true,
            }),
            defineField({
              name: 'preClassEmailFor',
              title: 'Pre-class email scheduled for class at',
              type: 'string',
              readOnly: true,
              hidden: true,
            }),
            defineField({
              name: 'preClassEmailId',
              title: 'Pre-class email ID (Resend)',
              type: 'string',
              readOnly: true,
              hidden: true,
            }),
          ],
          preview: {
            select: {
              name: 'customerName',
              email: 'customerEmail',
              status: 'status',
              guests: 'guests',
            },
            prepare({ name, email, status, guests }) {
              const icon = status === 'confirmed' ? '✅' : status === 'cancelled' ? '❌' : '⏳';
              const people = guests ?? 1;
              return {
                title: `${icon} ${name ?? 'Unknown'} · ${people} ${people === 1 ? 'person' : 'people'}`,
                subtitle: email ?? '—',
              };
            },
          },
        },
      ],
    }),
  ],
  orderings: [
    {
      title: 'Date (latest first)',
      name: 'dateLatest',
      by: [
        { field: 'date', direction: 'desc' },
        { field: 'startTime', direction: 'desc' },
      ],
    },
    {
      title: 'Date (earliest first)',
      name: 'dateSoonest',
      by: [
        { field: 'date', direction: 'asc' },
        { field: 'startTime', direction: 'asc' },
      ],
    },
  ],
  preview: {
    select: {
      // Always the English name, whatever language the first booking was made in
      courseEn: 'course.title.en',
      courseTitle: 'courseTitle',
      date: 'date',
      startTime: 'startTime',
      endTime: 'endTime',
      attendees: 'attendees',
    },
    prepare({ courseEn, courseTitle, date, startTime, endTime, attendees }) {
      const confirmed = ((attendees ?? []) as { status?: string; guests?: number }[]).filter((a) => a.status === 'confirmed');
      const people = confirmed.reduce((sum, a) => sum + (a.guests ?? 1), 0);
      const day = date
        ? new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
        : '?';
      const past = Boolean(date) && date < madridToday();
      const title = courseEn || courseTitle || 'Course';
      const subtitle =
        `${past ? 'Past · ' : ''}${day} · ${startTime ?? ''}–${endTime ?? ''} · ` +
        `${people} ${people === 1 ? 'person' : 'people'} (${confirmed.length} ${confirmed.length === 1 ? 'booking' : 'bookings'})`;
      // The icon marks past classes; a Studio style rule (PastSessionStyles) greys out their whole row
      return { title, subtitle, media: sessionIcon(past) };
    },
  },
});
