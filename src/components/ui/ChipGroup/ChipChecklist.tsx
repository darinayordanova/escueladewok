'use client';

import { Check } from '@/components/ui/icons';

import type { ChipOption } from './ChipGroup';
import styles from './ChipGroup.module.scss';

interface ChipChecklistProps<T extends string> {
  legend: string;
  /** Keep the legend for screen readers only, e.g. under a heading that already says it */
  hideLegend?: boolean;
  options: ChipOption<T>[];
  /** The ticked values */
  value: T[];
  onChange: (value: T[]) => void;
  /** Checkbox name, sent with the form */
  name: string;
  /** Wrap onto more lines at every width, instead of one scrolling row on phones */
  wrap?: boolean;
  className?: string;
}

/**
 * Several-choice pill group: ChipGroup's look on native checkboxes, so each chip is
 * announced as a checkbox and toggles with Space.
 */
export default function ChipChecklist<T extends string>({
  legend,
  hideLegend = false,
  options,
  value,
  onChange,
  name,
  wrap = false,
  className,
}: ChipChecklistProps<T>) {
  const toggle = (option: T, on: boolean) =>
    // Keep the options' own order, whatever order they were ticked in
    onChange(options.map((o) => o.value).filter((v) => (v === option ? on : value.includes(v))));

  return (
    <fieldset className={[styles.group, wrap ? styles.wrap : '', className ?? ''].filter(Boolean).join(' ')}>
      <legend className={hideLegend ? 'sr-only' : styles.legend}>{legend}</legend>
      <div className={styles.chips}>
        {options.map((option) => {
          const checked = value.includes(option.value);
          return (
            <label key={option.value} className={styles.chip}>
              <input
                type="checkbox"
                name={name}
                value={option.value}
                checked={checked}
                onChange={(e) => toggle(option.value, e.target.checked)}
                className={styles.input}
              />
              {checked && <Check size={14} className={styles.chipTick} />}
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
