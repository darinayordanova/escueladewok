'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useState } from 'react';

import PreferredDates from '@/components/sections/CorporateLanding/PreferredDates';
import Button from '@/components/ui/Button/Button';
import Checkbox from '@/components/ui/Checkbox/Checkbox';
import ChipChecklist from '@/components/ui/ChipGroup/ChipChecklist';
import ChipGroup from '@/components/ui/ChipGroup/ChipGroup';
import fieldStyles from '@/components/ui/Field/Field.module.scss';
import { FormStep, StepNav, StepProgress, StepSection, useFormSteps } from '@/components/ui/FormSteps/FormSteps';
import { ArrowRight, Check } from '@/components/ui/icons';
import Input from '@/components/ui/Input/Input';
import QuantityStepper from '@/components/ui/QuantityStepper/QuantityStepper';
import Textarea from '@/components/ui/Textarea/Textarea';
import { Link } from '@/i18n/navigation';
import { formatPrice } from '@/lib/format';

import styles from './AtHomeLanding.module.scss';
import { coverage } from './coverage';
import KitchenPhotos, { type KitchenPhoto } from './KitchenPhotos';
import { COURSES, DEFAULT_GUESTS, DEFAULT_MENU, type Diet, DIETS, type Menu, MENU_EVENT, MENUS, MIN_GUESTS } from './options';
import PriceEstimate from './PriceEstimate';
import { estimate } from './pricing';

type Required = 'dates' | 'name' | 'email' | 'phone' | 'postcode' | 'privacy';
type Errors = Partial<Record<Required, string>>;

const CONTACT_EMAIL = 'info@woklab.es';
const DATES_ID = 'ah-dates';
/** The steps' title keys (groups.*), in order */
const STEPS = ['event', 'table', 'you'] as const;

/** The field to focus for an error: the date picker's button, or the input by its name */
const fieldSelector = (key: Required) => (key === 'dates' ? `#${DATES_ID}` : `[name="${key}"]`);

interface AtHomeBookingFormProps {
  /** Last day the calendar offers (YYYY-MM-DD) */
  lastDate: string;
  /** Days we're closed: can't be picked */
  closedDates: string[];
  /** Days the chefs are busy (a booked class, or marked by the team): "limited availability" */
  limitedDates: string[];
}

/**
 * The booking request in three short steps, each with one job:
 * 1. The event: when, the menu (the flagship until they pick another) and how many, with the price.
 * 2. At the table: diets and photos of the kitchen. All optional.
 * 3. You and your price: how to reach them, the postcode (which says whether we're inside the M-40)
 *    and any other notes, then the price and the consent.
 * Each step is checked before the next opens. Sends to /api/at-home-enquiry and shows the
 * confirmation only once that answers. No payment here: the team confirms by email.
 */
export default function AtHomeBookingForm({ lastDate, closedDates, limitedDates }: AtHomeBookingFormProps) {
  const t = useTranslations('atHomePage.booking.form');
  const tMenus = useTranslations('atHomePage.menus');
  const locale = useLocale();
  const { formRef, step, count, isLast, goTo } = useFormSteps(STEPS.length);

  const [dates, setDates] = useState<string[]>([]);
  const [menu, setMenu] = useState<Menu>(DEFAULT_MENU);
  const [guests, setGuests] = useState(DEFAULT_GUESTS);
  const [diets, setDiets] = useState<Diet[]>([]);
  const [photos, setPhotos] = useState<KitchenPhoto[]>([]);
  // Kept in state for the live "inside the M-40?" note under the field
  const [postcode, setPostcode] = useState('');
  const [privacy, setPrivacy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'failed' | 'invalid'>('idle');
  const [sentTo, setSentTo] = useState<string | null>(null);

  // "Book this menu" on the page: pick it, open the first step and show the choice
  useEffect(() => {
    const take = (event: Event) => {
      const picked = (event as CustomEvent<Menu>).detail;
      if (!MENUS.includes(picked)) return;
      setMenu(picked);
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      goTo(0, (form) => {
        const chip = form.querySelector<HTMLInputElement>(`input[name="menu"][value="${picked}"]`);
        form.querySelector('#ah-menu')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
        chip?.focus({ preventScroll: true });
      });
    };
    window.addEventListener(MENU_EVENT, take);
    return () => window.removeEventListener(MENU_EVENT, take);
  }, [goTo]);

  const text = (key: string) => String(new FormData(formRef.current ?? undefined).get(key) ?? '').trim();
  const price = estimate(guests);
  const area = coverage(postcode);

  /** What is missing on one step (step 2 asks for nothing) */
  function check(index: number): Errors {
    const found: Errors = {};
    if (index === 0 && !dates.length) found.dates = t('errors.dates');
    if (index === 2) {
      if (!text('name')) found.name = t('errors.name');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text('email'))) found.email = t('errors.email');
      // At least 6 digits, ignoring spaces, dashes, brackets and a leading +
      if (text('phone').replace(/\D/g, '').length < 6) found.phone = t('errors.phone');
      if (!area) found.postcode = t('errors.postcode');
      if (!privacy) found.privacy = t('errors.privacy');
    }
    return found;
  }

  /** Shows the errors, on the step of the first one, with that field focused; false when there are none */
  function flag(found: Errors, onStep: number) {
    setErrors(found);
    const first = Object.keys(found)[0] as Required | undefined;
    if (!first) {
      setStatus('idle');
      return false;
    }
    setStatus('invalid');
    goTo(onStep, (form) => form.querySelector<HTMLElement>(fieldSelector(first))?.focus());
    return true;
  }

  function next() {
    if (!flag(check(step), step)) goTo(step + 1);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Enter in a field on an earlier step means Next
    if (!isLast) return next();

    // Every step again, in case something earlier was changed; open the first one with a problem
    for (let i = 0; i < count; i++) {
      if (flag(check(i), i)) return;
    }

    setStatus('sending');
    const email = text('email');
    // The answers as JSON, the photos as files beside them (the browser sets the multipart boundary)
    const body = new FormData();
    body.append(
      'data',
      JSON.stringify({
        dates,
        menu,
        swap: text('swap'),
        guests,
        postcode,
        diets,
        notes: text('notes'),
        name: text('name'),
        email,
        phone: text('phone'),
        website: text('website'),
        locale,
      }),
    );
    photos.forEach((photo, i) => body.append('photos', photo.blob, `kitchen-${i + 1}.jpg`));
    try {
      const res = await fetch('/api/at-home-enquiry', { method: 'POST', body });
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
            setPhotos([]);
            setPostcode('');
            setMenu(DEFAULT_MENU);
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

      {/* 1 · When and how many: two answers, and the price shows as they count */}
      <FormStep index={0} title={t('groups.event')} {...stepProps}>
        <PreferredDates
          id={DATES_ID}
          messages="atHomePage.booking.form"
          value={dates}
          onChange={(picked) => {
            setDates(picked);
            // A day picked clears the "choose a day" error straight away
            if (picked.length) setErrors((current) => ({ ...current, dates: undefined }));
          }}
          lastDate={lastDate}
          closedDates={closedDates}
          limitedDates={limitedDates}
          required
          error={errors.dates}
        />
        <div id="ah-menu" className={styles.field}>
          <ChipGroup
            legend={t('menu')}
            name="menu"
            value={menu}
            onChange={setMenu}
            options={MENUS.map((value) => ({ value, label: tMenus(`items.${value}.name`) }))}
            wrap
          />
          {/* What the chosen menu is, so they don't have to scroll back up to the menus */}
          <p className={styles.menuDishes} aria-live="polite">
            {COURSES.map((course) => tMenus(`items.${menu}.${course}`)).join(' · ')}
          </p>
        </div>
        {/* Optional: a dish they'd love to learn, swapped in for one on the menu */}
        <Input
          id="ah-swap"
          name="swap"
          label={t('swap')}
          hint={t('swapHint')}
          placeholder={t('swapPlaceholder')}
          maxLength={200}
        />
        <div className={styles.field}>
          <span className={fieldStyles.label} aria-hidden="true">{t('guests')}</span>
          <div className={styles.stepperRow}>
            <QuantityStepper
              value={guests}
              onChange={setGuests}
              min={MIN_GUESTS}
              label={t('guests')}
              decreaseLabel={t('fewer')}
              increaseLabel={t('more')}
              editable
              name="guests"
            />
            <span className={styles.stepperText} aria-live="polite">
              {t('peoplePrice', { count: guests, price: formatPrice(price.total, 'EUR', locale) })}
            </span>
          </div>
        </div>
      </FormStep>

      {/* 2 · Everything that helps the chef plan; nothing here is required */}
      <FormStep index={1} title={t('groups.table')} hint={t('tableHint')} {...stepProps}>
        <StepSection title={t('sections.diets')}>
          <ChipChecklist
            legend={t('diets')}
            hideLegend
            name="diets"
            value={diets}
            onChange={setDiets}
            options={DIETS.map((value) => ({ value, label: t(`dietOptions.${value}`) }))}
            wrap
          />
        </StepSection>
        <StepSection title={t('sections.kitchen')}>
          <KitchenPhotos id="ah-photos" value={photos} onChange={setPhotos} />
        </StepSection>
      </FormStep>

      {/* 3 · Who they are and where, then what it costs and the consent beside Send */}
      <FormStep index={2} title={t('groups.you')} {...stepProps}>
        <StepSection title={t('sections.details')}>
          <Input id="ah-name" name="name" label={t('name')} autoComplete="name" required error={errors.name} />
          <div className={styles.formRow}>
            <Input id="ah-email" name="email" type="email" label={t('email')} autoComplete="email" required error={errors.email} />
            <Input id="ah-phone" name="phone" type="tel" label={t('phone')} autoComplete="tel" placeholder="+34" required error={errors.phone} />
          </div>
          <div className={styles.field}>
            <Input
              id="ah-postcode"
              name="postcode"
              label={t('postcode')}
              hint={t('postcodeHint')}
              autoComplete="postal-code"
              inputMode="numeric"
              maxLength={5}
              placeholder="28004"
              value={postcode}
              onChange={(e) => {
                // Digits only, as typed or pasted ("28 004" → "28004")
                const typed = e.target.value.replace(/\D/g, '').slice(0, 5);
                setPostcode(typed);
                if (coverage(typed)) setErrors((current) => ({ ...current, postcode: undefined }));
              }}
              required
              error={errors.postcode}
              fieldClassName={styles.postcodeField}
            />
            {/* Worked out from the postcode: inside the M-40 we come; beyond it the team confirms first */}
            <p className={styles.coverageNote} data-coverage={area ?? undefined} role="status">
              {area && t(`coverage.${area}`)}
            </p>
          </div>
          <Textarea
            id="ah-notes"
            name="notes"
            label={t('notes')}
            placeholder={t('notesHint')}
            rows={3}
            maxLength={3000}
          />
        </StepSection>

        <StepSection title={t('sections.price')}>
          <PriceEstimate estimate={price} />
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
                aria-describedby={errors.privacy ? 'ah-privacy-error' : undefined}
              />
              {errors.privacy && <p id="ah-privacy-error" className={styles.fieldError}>{errors.privacy}</p>}
            </div>
          </div>
        </StepSection>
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
            {/* The short label on phones, the full one from tablets up; only one is ever shown */}
            <span className={styles.submitShort}>{t('submitShort')}</span>
            <span className={styles.submitLong}>{t('submit')}</span> <ArrowRight size={18} />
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
