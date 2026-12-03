import { defineField, defineType } from 'sanity';

/**
 * The after-class 10% return code: one per email address, claimed on the /thank-you
 * page (the QR code shown at the end of a class). Created by /api/return-code; read-only here.
 */
export const returnCode = defineType({
  name: 'returnCode',
  title: 'Return code',
  type: 'document',
  readOnly: true,
  fields: [
    defineField({ name: 'email', title: 'Email', type: 'string' }),
    defineField({ name: 'code', title: 'Code', type: 'string', description: 'Single-use Stripe promotion code, 10% off one class booking' }),
    defineField({ name: 'expiresAt', title: 'Expires at', type: 'datetime' }),
    defineField({
      name: 'stripeMode',
      title: 'Stripe mode',
      type: 'string',
      description: '"test" codes were made while developing and only work in Stripe test mode, not on the live site',
    }),
    defineField({ name: 'locale', title: 'Language', type: 'string' }),
    defineField({ name: 'emailedAt', title: 'Last emailed at', type: 'datetime' }),
    defineField({ name: 'newsletterOptIn', title: 'Ticked the newsletter box', type: 'boolean', description: 'They still had to confirm by email: see Subscribers' }),
    // ─── Proof of the terms being accepted ───────────────────────────────────
    defineField({ name: 'termsVersion', title: 'Terms checkbox version', type: 'string' }),
    defineField({ name: 'termsText', title: 'Terms checkbox text shown', type: 'text', rows: 2 }),
    defineField({ name: 'termsAcceptedAt', title: 'Accepted at', type: 'datetime' }),
    // Salted hash of the network, to cap claims per day; never the address itself
    defineField({ name: 'networkHash', title: 'Network (hashed)', type: 'string', hidden: true }),
  ],
  orderings: [{ title: 'Newest first', name: 'createdNewest', by: [{ field: '_createdAt', direction: 'desc' }] }],
  preview: {
    select: { email: 'email', code: 'code' },
    prepare: ({ email, code }) => ({ title: email ?? '—', subtitle: code }),
  },
});
