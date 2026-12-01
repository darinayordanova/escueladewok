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
  /** Days the team blocked: still selectable, marked "no availability" */
  blockedDates: string[];
  /** Days with a booked class: still selectable, marked "limited availability" */
  limitedDates: string[];
}

type Availability = 'none' | 'limited';

/** Several preferred days from a calendar of the coming months; blocked and busy days are marked. */
export default function PreferredDates({ id, value, onChange, lastDate, closedDates, blockedDates, limitedDates }: PreferredDatesProps) {
  const t = useTranslations('corporatePage.enquiry.form');
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [today] = useState(todayISO);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closed = new Set(closedDates);
  const blocked = new Set(blockedDates);
  const limited = new Set(limitedDates);
  const availability = (date: string): Availability | null =>
    blocked.has(date) ? 'none' : limited.has(date) ? 'limited' : null;
  const noteLabel = { none: t('noAvailability'), limited: t('limited') } satisfies Record<Availability, string>;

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
    <Field label={t('date')} id={id}>
      {(control) => (
        <div ref={containerRef}>
          {/* The calendar opens under the control, over the chosen days */}
          <div className={styles.anchor}>
          <button
            ref={triggerRef}
            type="button"
            className={[styles.control, open ? styles.controlOpen : ''].filter(Boolean).join(' ')}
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
                describeDate={(date) => {
                  const state = availability(date);
                  return state ? noteLabel[state] : undefined;
                }}
                renderIndicator={(date) => {
                  const state = availability(date);
                  return state && date >= today ? <span className={`${styles.dot} ${styles[`dot-${state}`]}`} aria-hidden="true" /> : null;
                }}
              />
              <ul className={styles.legend}>
                {(['limited', 'none'] as const).map((state) => (
                  <li key={state}>
                    <span className={`${styles.legendDot} ${styles[`dot-${state}`]}`} aria-hidden="true" />
                    {noteLabel[state]}
                  </li>
                ))}
              </ul>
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
                  {availability(date) && (
                    <span className={`${styles.chipNote} ${styles[`dot-${availability(date)}`]}`}>{noteLabel[availability(date)!]}</span>
                  )}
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
