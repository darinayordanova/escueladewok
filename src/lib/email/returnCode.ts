import { getTranslations } from 'next-intl/server';
import { Resend } from 'resend';

import type { Locale } from '@/types';

import { button, codeBox, emailLayout, eyebrow, heading, note, paragraph, siteLink, steps } from './layout';
import { formatCodeExpiry } from './subscribe';

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM_EMAIL = process.env.EMAIL_FROM ?? 'noreply@woklab.es';
const REPLY_TO = process.env.OWNER_EMAIL ?? 'info@woklab.es';

/** The after-class return code (from the /thank-you page): 10% off the next booking. */
export async function sendReturnCodeEmail({ to, locale, code, expiresAt }: { to: string; locale: Locale; code: string; expiresAt: string }) {
  const t = await getTranslations({ locale, namespace: 'returnCode' });
  const until = formatCodeExpiry(expiresAt, locale);

  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to,
    replyTo: REPLY_TO,
    subject: t('emailSubject'),
    html: emailLayout({
      locale,
      preheader: t('emailPreheader', { code }),
      body: [
        eyebrow('Wok Lab'),
        heading(t('emailHeading')),
        paragraph(t('emailBody')),
        codeBox(t('codeLabel'), code, t('codeValidUntil', { date: until })),
        steps([t('emailStep1'), t('emailStep2'), t('emailStep3')]),
        button(t('emailButton'), siteLink(locale, '/courses')),
        note(t('emailNote')),
      ].join(''),
    }),
  });

  if (error) throw new Error(`Return code email failed: ${error.message}`);
}
