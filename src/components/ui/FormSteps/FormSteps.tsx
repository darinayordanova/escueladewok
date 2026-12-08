'use client';

import { useTranslations } from 'next-intl';
import { Fragment, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';

import Button from '@/components/ui/Button/Button';
import { ArrowLeft, ArrowRight, Check } from '@/components/ui/icons';

import styles from './FormSteps.module.scss';

/** Runs once the step it was given to has rendered, in place of the default (focus the step's heading) */
type AfterMove = (form: HTMLFormElement) => void;

/** The step's heading takes focus, so a screen reader announces the new step; the form's top comes into view. */
function showStep(form: HTMLFormElement, step: number) {
  const heading = form.querySelector<HTMLElement>(`[data-step="${step}"] [data-step-heading]`);
  heading?.focus({ preventScroll: true });
  const top = form.getBoundingClientRect().top;
  // Only when the top has scrolled out of view (under the sticky header)
  if (top < 100) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: top - 120, behavior: calm ? 'auto' : 'smooth' });
  }
}

/**
 * One form split into steps. Every step stays mounted (the others are `hidden`), so what was typed
 * survives Back and Next and the whole form is still in its FormData on submit.
 */
export function useFormSteps(count: number) {
  const formRef = useRef<HTMLFormElement>(null);
  // `move` changes on every goTo, also to the same step, so the effect below runs each time
  const [{ step, move }, setState] = useState({ step: 0, move: 0 });
  const after = useRef<AfterMove | null>(null);

  useEffect(() => {
    const form = formRef.current;
    if (!move || !form) return;
    const run = after.current;
    after.current = null;
    if (run) run(form);
    else showStep(form, step);
  }, [move, step]);

  const goTo = useCallback(
    (next: number, then?: AfterMove) => {
      after.current = then ?? null;
      setState((s) => ({ step: Math.min(Math.max(next, 0), count - 1), move: s.move + 1 }));
    },
    [count],
  );

  return { formRef, step, count, isLast: step === count - 1, goTo };
}

/** The numbered steps above the form; finished ones can be clicked to go back to them. */
export function StepProgress({ titles, current, onGoTo }: { titles: string[]; current: number; onGoTo: (step: number) => void }) {
  const t = useTranslations('common.formSteps');
  return (
    <nav aria-label={t('label')}>
      <ol className={styles.progress}>
        {titles.map((title, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'todo';
          const content = (
            <>
              <span className={styles.dot} aria-hidden="true">
                {state === 'done' ? <Check size={14} /> : i + 1}
              </span>
              <span className={styles.title}>
                {title}
                {state === 'done' && <span className="sr-only"> ({t('completed')})</span>}
              </span>
            </>
          );
          return (
            <li key={title} className={styles.item} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
              {state === 'done' ? (
                <button type="button" className={styles.itemButton} onClick={() => onGoTo(i)}>{content}</button>
              ) : (
                <span className={styles.itemButton}>{content}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** One step's fields: hidden unless it is the current one. Its heading takes focus when the step opens. */
export function FormStep({
  index,
  current,
  count,
  title,
  hint,
  children,
}: {
  index: number;
  current: number;
  count: number;
  title: string;
  /** One line under the title, e.g. that the whole step is optional */
  hint?: string;
  children: ReactNode;
}) {
  const t = useTranslations('common.formSteps');
  const hintId = `step-${index}-hint`;
  return (
    <fieldset className={styles.step} data-step={index} hidden={index !== current} aria-describedby={hint ? hintId : undefined}>
      <legend className={styles.legend} tabIndex={-1} data-step-heading>
        <span className={styles.legendCount}>{t('stepOf', { current: index + 1, total: count })}</span>
        {title}
      </legend>
      {hint && <p id={hintId} className={styles.hint}>{hint}</p>}
      <div className={styles.body}>{children}</div>
    </fieldset>
  );
}

/** A titled group inside a step ("Your details", "Your price"), set apart by a rule from the one before. */
export function StepSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section} aria-label={title}>
      <h4 className={styles.sectionTitle}>{title}</h4>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
}

/** Back, and Next or the form's own submit button on the last step; `note` sits under them. */
export function StepNav({
  step,
  isLast,
  onBack,
  onNext,
  submit,
  note,
}: {
  step: number;
  isLast: boolean;
  onBack: () => void;
  onNext: () => void;
  submit: ReactNode;
  note?: ReactNode;
}) {
  const t = useTranslations('common.formSteps');
  return (
    <div className={styles.nav}>
      <div className={styles.navButtons}>
        {step > 0 && (
          <Button type="button" variant="ghost" size="md" onClick={onBack} className={styles.back}>
            <ArrowLeft size={18} /> {t('back')}
          </Button>
        )}
        {/* Keyed apart: if React reused Next's <button> for submit, the click that opens the last step
            would finish as a submit of that step, since the browser acts on the click after React re-renders */}
        {isLast ? (
          <Fragment key="submit">{submit}</Fragment>
        ) : (
          <Button key="next" type="button" onClick={onNext}>
            {t('next')} <ArrowRight size={18} />
          </Button>
        )}
      </div>
      {note && <div className={styles.navNote}>{note}</div>}
    </div>
  );
}
