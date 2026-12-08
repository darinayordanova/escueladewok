'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useState } from 'react';

import Button from '@/components/ui/Button/Button';
import Checkbox from '@/components/ui/Checkbox/Checkbox';
import Dropdown from '@/components/ui/Dropdown/Dropdown';
import fieldStyles from '@/components/ui/Field/Field.module.scss';
import { FormStep, StepNav, StepProgress, useFormSteps } from '@/components/ui/FormSteps/FormSteps';
import { ArrowRight, Check, ChevronDown } from '@/components/ui/icons';
import Input from '@/components/ui/Input/Input';
import QuantityStepper from '@/components/ui/QuantityStepper/QuantityStepper';
import Textarea from '@/components/ui/Textarea/Textarea';
import { Link } from '@/i18n/navigation';

import styles from './CorporateLanding.module.scss';
import {
  EXTRAS,
  type Format,
  FORMATS,
  LANGUAGES,
  MENUS,
  type MenuKey,
  MIN_GROUP,
} from './options';
import PreferredDates from './PreferredDates';
import { PREFILL_EVENT, type Prefill } from './prefill';

type MenuChoice = MenuKey | 'help';
type Required = 'name' | 'email' | 'phone' | 'privacy';
type Errors = Partial<Record<Required, string>>;

const CONTACT_EMAIL = 'info@woklab.es';
/** Extras shown before "Show more" */
const EXTRAS_SHOWN = 2;
/** The steps' title keys (groups.*), in order: what they're planning first, who they are last */
const STEPS = ['event', 'details', 'you'] as const;
const EVENT_STEP = 0;
const DETAILS_STEP = 1;

/**
 * The enquiry form in three steps: the event, the details, then who they are. Each step is checked
 * before the next opens. It sends to /api/corporate-enquiry and shows the confirmation only once that answers.
 */
interface CorporateEventFormProps {
  initialFormat?: Format;
  initialExtras?: string[];
  /** Last day the calendar offers (YYYY-MM-DD) */
  lastDate: string;
  /** Days we're closed: can't be picked */
  closedDates: string[];
  /** Days with a booked class or marked by the team: "limited availability" */
  limitedDates: string[];
}

export default function CorporateEventForm({ initialFormat, initialExtras = [], lastDate, closedDates, limitedDates }: CorporateEventFormProps) {
  const t = useTranslations('corporatePage.enquiry.form');
  const tMenus = useTranslations('corporatePage.menus');
  const locale = useLocale();
  const { formRef, step, count, isLast, goTo } = useFormSteps(STEPS.length);

  const [format, setFormat] = useState<Format>(initialFormat ?? 'wokLab');
  const [language, setLanguage] = useState<string>(locale === 'es' ? 'es' : 'en');
  const [groupSize, setGroupSize] = useState(12);
  const [dates, setDates] = useState<string[]>([]);
  const [menu, setMenu] = useState<MenuChoice>('help');
  const [extras, setExtras] = useState<string[]>(initialExtras);
  const [allExtras, setAllExtras] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'failed' | 'invalid'>('idle');
  const [sentTo, setSentTo] = useState<string | null>(null);

  const toggleExtra = (key: string, on: boolean) => setExtras((list) => (on ? [...list, key] : list.filter((k) => k !== key)));

  // A format card or "Add it to your request" elsewhere on the page: take the choice, open the step
  // that shows it (the format on The event, the extras on Details), scroll to it and flash it
  useEffect(() => {
    const take = (event: Event) => {
      const { format: picked, extra } = (event as CustomEvent<Prefill>).detail;
      if (picked) setFormat(picked);
      if (extra) setExtras((list) => (list.includes(extra) ? list : [...list, extra]));

      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // Once that step has rendered with the new choice
      goTo(extra ? DETAILS_STEP : EVENT_STEP, (form) => {
        const target = extra
          ? form.querySelector<HTMLInputElement>(`input[name="extras"][value="${extra}"]`)
          : picked
            ? form.querySelector<HTMLButtonElement>('#ce-format')
            : null;
        if (extra && target) {
          target.closest('label')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
        } else if (target) {
          target.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
        } else {
          document.getElementById('enquire')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
        }
        target?.focus({ preventScroll: true });
        // The ticked extra's row, or the format dropdown itself
        const shown = target instanceof HTMLButtonElement ? target : target?.closest('label');
        if (shown && !calm) {
          shown.animate(
            [{ boxShadow: '0 0 0 0 rgba(134, 10, 21, 0.35)' }, { boxShadow: '0 0 0 10px rgba(134, 10, 21, 0)' }],
            { duration: 900, delay: 450, iterations: 2, easing: 'ease-out' },
          );
        }
      });
    };
    window.addEventListener(PREFILL_EVENT, take);
    return () => window.removeEventListener(PREFILL_EVENT, take);
  }, [goTo]);

  const text = (key: string) => String(new FormData(formRef.current ?? undefined).get(key) ?? '').trim();

  /** What is missing on one step (only the last asks for anything) */
  function check(index: number): Errors {
    const found: Errors = {};
    if (index === STEPS.length - 1) {
      if (!text('name')) found.name = t('errors.name');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text('email'))) found.email = t('errors.email');
      // At least 6 digits, ignoring spaces, dashes, brackets and a leading +
      if (text('phone').replace(/\D/g, '').length < 6) found.phone = t('errors.phone');
      if (!privacy) found.privacy = t('errors.privacy');
    }
    return found;
  }

  /** Shows the errors, on the step of the first one, with that field focused; false when there are none */
  function flag(found: Errors, onStep: number) {
    setErrors(found);
    const first = Object.keys(found)[0];
    if (!first) {
      setStatus('idle');
      return false;
    }
    setStatus('invalid');
    goTo(onStep, (form) => form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus());
    return true;
  }

  function next() {
    if (!flag(check(step), step)) goTo(step + 1);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Enter in a field on an earlier step means Next
    if (!isLast) return next();
    for (let i = 0; i < count; i++) {
      if (flag(check(i), i)) return;
    }

    setStatus('sending');
    const email = text('email');
    try {
      const res = await fetch('/api/corporate-enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          groupSize,
          dates,
          menu,
          language: text('language'),
          budget: text('budget'),
          extras,
          name: text('name'),
          email,
          phone: text('phone'),
          message: text('message'),
          website: text('website'),
          locale,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setSentTo(email);
      setStatus('idle');
    } catch {
      // Everything typed stays in the form
      setStatus('failed');
    }
  }

  if (sentTo) {
    return (
      <div className={`${styles.formCard} ${styles.sentCard}`} role="status">
        <span className={styles.sentTick} aria-hidden="true"><Check size={28} /></span>
        <p className={styles.sentTitle}>{t('sentTitle')}</p>
        <p className={styles.sentText}>{t('sentText', { email: sentTo })}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setSentTo(null);
            goTo(0);
          }}
        >
          {t('again')}
        </Button>
      </div>
    );
  }

  const invalidCount = Object.values(errors).filter(Boolean).length;
  const stepProps = { current: step, count };

  return (
    <form ref={formRef} className={styles.formCard} onSubmit={submit} noValidate>
      <StepProgress titles={STEPS.map((key) => t(`groups.${key}`))} current={step} onGoTo={goTo} />

      <FormStep index={EVENT_STEP} title={t('groups.event')} {...stepProps}>
        <div className={styles.formRow}>
          <Dropdown
            id="ce-format"
            name="format"
            label={t('format')}
            value={format}
            onChange={setFormat}
            options={FORMATS.map((value) => ({ value, label: t(`formats.${value}`) }))}
          />
          <div className={styles.field}>
            <span className={fieldStyles.label} aria-hidden="true">{t('groupSize')}</span>
            <div className={styles.stepperRow}>
              <QuantityStepper
                value={groupSize}
                onChange={setGroupSize}
                min={MIN_GROUP}
                label={t('groupSize')}
                decreaseLabel={t('fewer')}
                increaseLabel={t('more')}
                editable
                name="groupSize"
              />
              <span className={styles.stepperText}>{t('people', { count: groupSize })}</span>
            </div>
          </div>
        </div>
        <div className={styles.formRow}>
          <PreferredDates id="ce-dates" value={dates} onChange={setDates} lastDate={lastDate} closedDates={closedDates} limitedDates={limitedDates} />
          <Dropdown
            id="ce-menu"
            name="menu"
            label={t('menu')}
            value={menu}
            onChange={setMenu}
            options={[
              ...MENUS.map((m) => ({ value: m.key as MenuChoice, label: tMenus(`${m.key}.name`) })),
              { value: 'help' as MenuChoice, label: t('menuHelp') },
            ]}
          />
        </div>
      </FormStep>

      <FormStep index={DETAILS_STEP} title={t('groups.details')} hint={t('detailsHint')} {...stepProps}>
        <div className={styles.formRow}>
          <Dropdown
            id="ce-language"
            name="language"
            label={t('language')}
            value={language}
            onChange={setLanguage}
            options={LANGUAGES.map((key) => ({ value: key, label: t(`languages.${key}`) }))}
          />
          <Input id="ce-budget" name="budget" label={t('budget')} maxLength={60} />
        </div>
        <fieldset className={styles.checkList}>
          <legend className={fieldStyles.label}>{t('extras')}</legend>
          {/* The first two show; the rest open on request, and stay open once one of them is ticked */}
          {EXTRAS.filter((key, i) => i < EXTRAS_SHOWN || allExtras || extras.includes(key)).map((key) => (
            <Checkbox
              key={key}
              name="extras"
              value={key}
              label={t(`extraOptions.${key}`)}
              checked={extras.includes(key)}
              onChange={(e) => toggleExtra(key, e.target.checked)}
            />
          ))}
          {EXTRAS.length > EXTRAS_SHOWN && !EXTRAS.slice(EXTRAS_SHOWN).some((key) => extras.includes(key)) && (
            <button type="button" className={styles.moreButton} aria-expanded={allExtras} onClick={() => setAllExtras((open) => !open)}>
              {allExtras ? t('extrasFewer') : t('extrasMore', { count: EXTRAS.length - EXTRAS_SHOWN })}
              <ChevronDown size={16} className={allExtras ? styles.moreOpen : undefined} />
            </button>
          )}
        </fieldset>
        <Textarea id="ce-message" name="message" label={t('message')} placeholder={t('messageHint')} rows={4} maxLength={3000} />
      </FormStep>

      <FormStep index={2} title={t('groups.you')} {...stepProps}>
        <Input id="ce-name" name="name" label={t('name')} autoComplete="name" required error={errors.name} />
        <div className={styles.formRow}>
          <Input id="ce-email" name="email" type="email" label={t('email')} autoComplete="email" required error={errors.email} />
          <Input id="ce-phone" name="phone" type="tel" label={t('phone')} autoComplete="tel" placeholder="+34" required error={errors.phone} />
        </div>
        <div className={styles.consents}>
          <div className={styles.field}>
            <Checkbox
              name="privacy"
              label={t.rich('privacy', {
                link: (chunks) => (
                  <Link href="/privacy" target="_blank" className={styles.privacyLink}>
                    {chunks}
                  </Link>
                ),
              })}
              checked={privacy}
              onChange={(e) => setPrivacy(e.target.checked)}
              aria-invalid={errors.privacy ? true : undefined}
              aria-describedby={errors.privacy ? 'ce-privacy-error' : undefined}
            />
            {errors.privacy && <p id="ce-privacy-error" className={styles.fieldError}>{errors.privacy}</p>}
          </div>
        </div>
      </FormStep>

      {/* Honeypot: hidden from people, filled in by bots */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className={styles.honeypot} />

      <StepNav
        step={step}
        isLast={isLast}
        onBack={() => {
          setErrors({});
          setStatus('idle');
          goTo(step - 1);
        }}
        onNext={next}
        note={<p className={styles.requiredNote}>{t('required')}</p>}
        submit={
          <Button type="submit" isLoading={status === 'sending'}>
            {t('submit')} <ArrowRight size={18} />
          </Button>
        }
      />
      <p className={styles.formStatus} role="status">
        {status === 'sending' && t('sending')}
        {status === 'invalid' && invalidCount > 0 && t('invalid', { count: invalidCount })}
        {status === 'failed' && t('failed', { email: CONTACT_EMAIL })}
      </p>
    </form>
  );
}
