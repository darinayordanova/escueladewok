'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import Button from '@/components/ui/Button/Button';
import Field from '@/components/ui/Field/Field';
import { Calendar, ChevronDown, Close } from '@/components/ui/icons';
import MonthCalendar from '@/components/ui/MonthCalendar/MonthCalendar';
import { todayISO } from '@/lib/courses/timeslots';

import styles from './PreferredDates.module.scss';

interface PreferredDatesProps {
  id: string;
  /** Chosen days, "YYYY-MM-DD", in date order */
  value: string[];
  onChange: (dates: string[]) => void;
  /** Last day on offer */
  lastDate: string;
  /** Days we're closed, such as holidays: greyed out, can't be picked */
  closedDates: string[];
  /** Days with a booked class or marked by the team: still selectable, marked "limited availability" */
  limitedDates: string[];
  /** Where its words live: date, datePick, datesChosen, limited, datesDone, removeDate */
  messages?: 'corporatePage.enquiry.form' | 'atHomePage.booking.form';
  /** Shown under the control, which is then marked invalid */
  error?: string;
  required?: boolean;
}

/** Several preferred days from a calendar of the coming months; closed days are greyed out, busy days marked. */
export default function PreferredDates({
  id,
  value,
  onChange,
  lastDate,
  closedDates,
  limitedDates,
  messages = 'corporatePage.enquiry.form',
  error,
  required,
}: PreferredDatesProps) {
  const t = useTranslations(messages);
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [today] = useState(todayISO);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closed = new Set(closedDates);
  const limited = new Set(limitedDates);

  // Close on outside click or Escape (returning focus to the trigger)
  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = (date: string) =>
    onChange(value.includes(date) ? value.filter((d) => d !== date) : [...value, date].sort());

  const short = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const format = (date: string) => short.format(new Date(`${date}T12:00:00`));

  return (
    <Field label={t('date')} id={id} error={error} required={required}>
      {(control) => (
        <div ref={containerRef}>
          {/* The calendar opens under the control, over the chosen days */}
          <div className={styles.anchor}>
          <button
            ref={triggerRef}
            type="button"
            className={[styles.control, open ? styles.controlOpen : '', error ? styles.controlError : ''].filter(Boolean).join(' ')}
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-haspopup="dialog"
            id={control.id}
            aria-describedby={control['aria-describedby']}
          >
            <Calendar size={18} className={styles.icon} />
            <span className={value.length ? styles.value : styles.placeholder}>
              {value.length ? t('datesChosen', { count: value.length }) : t('datePick')}
            </span>
            <ChevronDown size={18} className={[styles.chevron, open ? styles.chevronOpen : ''].filter(Boolean).join(' ')} />
          </button>

          {open && (
            <div className={styles.popover} role="dialog" aria-label={t('date')}>
              <MonthCalendar
                value=""
                onSelect={toggle}
                locale={locale}
                initialDate={value[0]}
                maxDate={lastDate}
                isDateSelected={(date) => value.includes(date)}
                isDateDisabled={(date) => date < today || date > lastDate || closed.has(date)}
                describeDate={(date) => (limited.has(date) ? t('limited') : undefined)}
                renderIndicator={(date) => (limited.has(date) && date >= today ? <span className={styles.dot} aria-hidden="true" /> : null)}
              />
              <p className={styles.legend}>
                <span className={styles.legendDot} aria-hidden="true" />
                {t('limited')}
              </p>
              <div className={styles.popoverFoot}>
                <Button type="button" size="sm" onClick={() => { setOpen(false); triggerRef.current?.focus(); }}>
                  {t('datesDone')}
                </Button>
              </div>
            </div>
          )}
          </div>

          {value.length > 0 && (
            <ul className={styles.chosen} aria-label={t('date')}>
              {value.map((date) => (
                <li key={date} className={styles.chip}>
                  <span>{format(date)}</span>
                  {limited.has(date) && <span className={styles.chipNote}>{t('limited')}</span>}
                  <button type="button" className={styles.remove} onClick={() => toggle(date)} aria-label={t('removeDate', { date: format(date) })}>
                    <Close size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Field>
  );
}
