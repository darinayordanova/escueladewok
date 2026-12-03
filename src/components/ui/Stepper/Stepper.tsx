import { useTranslations } from 'next-intl';

import styles from './Stepper.module.scss';

interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  label?: string;
}

export default function Stepper({ value, onChange, min = 1, max, label }: StepperProps) {
  const t = useTranslations('common.a11y');
  return (
    <div className={styles.stepper} role="group" aria-label={label}>
      <button
        type="button"
        className={styles.btn}
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={t('decrease')}
      >
        −
      </button>
      <span className={styles.value} aria-live="polite">{value}</span>
      <button
        type="button"
        className={styles.btn}
        onClick={() => onChange(value + 1)}
        disabled={max !== undefined && value >= max}
        aria-label={t('increase')}
      >
        +
      </button>
    </div>
  );
}
