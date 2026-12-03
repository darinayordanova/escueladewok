'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';

import Button from '@/components/ui/Button/Button';
import Checkbox from '@/components/ui/Checkbox/Checkbox';
import { Check } from '@/components/ui/icons';
import Input from '@/components/ui/Input/Input';
import { Link } from '@/i18n/navigation';
import { trackEvent } from '@/lib/analytics/events';
import { trackPixel } from '@/lib/analytics/metaPixel';

import styles from './ReturnCode.module.scss';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The after-class page (the QR code shown at the end of a class): a short note from the
 * kitchen with the thanks, the offer set like a line of a menu, and the form; beside it
 * (below it, on phones) the next classes to come back to. The code itself only goes out by email.
 */
export default function ReturnCode({ upcoming }: { upcoming?: ReactNode }) {
  const t = useTranslations('returnCode');
  const tNews = useTranslations('newsletter');
  const locale = useLocale();
  const uid = useId();
  const emailRef = useRef<HTMLInputElement>(null);
  const termsRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState('');
  const [terms, setTerms] = useState(false);
  const [newsletter, setNewsletter] = useState(false);
  const [website, setWebsite] = useState(''); // honeypot
  const [errors, setErrors] = useState<{ email?: string; terms?: string }>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error' | 'limited'>('idle');
  const [sentTo, setSentTo] = useState({ email: '', newsletter: false });

  const termsErrorId = `${uid}-terms-error`;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const next: typeof errors = {};
    if (!EMAIL_RE.test(email.trim())) next.email = t('invalidEmail');
    if (!terms) next.terms = t('termsRequired');
    setErrors(next);
    if (next.email) return emailRef.current?.focus();
    if (next.terms) return termsRef.current?.focus();

    setStatus('sending');
    try {
      const res = await fetch('/api/return-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, terms, newsletter, locale, website }),
      });
      if (res.status === 429) return setStatus('limited');
      if (!res.ok) throw new Error('Request failed');
      setSentTo({ email: email.trim(), newsletter });
      setStatus('sent');
      trackPixel('Lead', { content_name: 'return-code' });
      trackEvent('return_code_claimed', { newsletter });
    } catch {
      setStatus('error'); // everything typed stays
    }
  }

  // The terms open in a new tab, so ticking the box later doesn't lose what was typed
  const inlineLink = (href: string) =>
    function InlineLink(chunks: React.ReactNode) {
      return (
        <Link href={href} target={href === '/terms' ? '_blank' : undefined} className={styles.inlineLink}>
          {chunks}
        </Link>
      );
    };

  return (
    <section className={styles.page}>
      <div className={[styles.layout, upcoming ? styles.withUpcoming : ''].filter(Boolean).join(' ')}>
        <div className={styles.inner}>
          <h1 className={styles.title}>{t.rich('title', { em: (chunks) => <em className={styles.accent}>{chunks}</em> })}</h1>

          {status === 'sent' ? (
            <div className={styles.sent} role="status">
              <span className={styles.sentIcon} aria-hidden="true">
                <Check size={22} />
              </span>
              <h2 className={styles.sentTitle}>{t('sentTitle')}</h2>
              <p className={styles.sentBody}>{t('sentBody', { email: sentTo.email })}</p>
              {sentTo.newsletter && <p className={styles.sentBody}>{t('sentNewsletter')}</p>}
              <Button href="/courses" variant="outline" className={styles.sentCta}>
                {t('seeClasses')}
              </Button>
            </div>
          ) : (
            <>
              <p className={styles.lead}>{t('lead')}</p>

              {/* The offer, set like a line of a menu */}
              <div className={styles.offer}>
                <p className={styles.offerAmount} aria-hidden="true">
                  10<span className={styles.offerPct}>%</span>
                </p>
                <div>
                  <p className={styles.offerLine}>
                    <span className="sr-only">10% </span>
                    {t('offerLine')}
                  </p>
                  <p className={styles.offerSub}>{t('offerSub')}</p>
                </div>
              </div>

              <form className={styles.form} onSubmit={handleSubmit} noValidate>
                <Input
                  ref={emailRef}
                  id={`${uid}-email`}
                  label={t('emailLabel')}
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder={t('emailPlaceholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={errors.email}
                />

                <div className={styles.boxes}>
                  <div className={styles.boxField}>
                    <Checkbox
                      ref={termsRef}
                      name="terms"
                      label={t.rich('terms', { link: inlineLink('/terms') })}
                      checked={terms}
                      onChange={(e) => setTerms(e.target.checked)}
                      aria-invalid={errors.terms ? true : undefined}
                      aria-describedby={errors.terms ? termsErrorId : undefined}
                      className={styles.box}
                      labelClassName={styles.boxLabel}
                    />
                    {errors.terms && (
                      <p id={termsErrorId} className={styles.error}>
                        {errors.terms}
                      </p>
                    )}
                  </div>

                  <Checkbox
                    name="newsletter"
                    label={tNews('consent')}
                    checked={newsletter}
                    onChange={(e) => setNewsletter(e.target.checked)}
                    className={styles.box}
                    labelClassName={styles.boxLabel}
                  />
                </div>

                <Button type="submit" size="lg" fullWidth isLoading={status === 'sending'} disabled={status === 'sending'}>
                  {status === 'sending' ? t('sending') : t('submit')}
                </Button>

                <p className={styles.status} role="status">
                  {status === 'error' ? t('error') : status === 'limited' ? t('limited') : ''}
                </p>

                <p className={styles.notice}>
                  {t('finePrint')} {tNews.rich('notice', { link: inlineLink('/privacy') })}
                </p>

                {/* Hidden from people; bots fill it in */}
                <div className={styles.trap} aria-hidden="true">
                  <label htmlFor={`${uid}-website`}>Website</label>
                  <input
                    id={`${uid}-website`}
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>
              </form>
            </>
          )}

          <p className={styles.signOff}>
            {t('signOff')}
            <span className={styles.signature}>{t('signature')}</span>
          </p>
        </div>

        {upcoming && <aside className={styles.upcoming}>{upcoming}</aside>}
      </div>
    </section>
  );
}
