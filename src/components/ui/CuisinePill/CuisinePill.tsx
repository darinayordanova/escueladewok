import { CUISINE_BG, CUISINE_COLOR, CUISINE_FALLBACK_COLOR, LIGHT_PILL_CUISINES } from '@/lib/cuisine';
import type { CuisineType } from '@/types';

import styles from './CuisinePill.module.scss';

interface CuisinePillProps {
  cuisine: CuisineType | string;
  label: string;
  className?: string;
}

export default function CuisinePill({ cuisine, label, className }: CuisinePillProps) {
  const color = CUISINE_COLOR[cuisine] ?? CUISINE_FALLBACK_COLOR;
  const light = LIGHT_PILL_CUISINES.has(cuisine);

  return (
    <span
      className={[styles.pill, className ?? ''].filter(Boolean).join(' ')}
      style={
        light
          ? ({ '--pill-bg': CUISINE_BG[cuisine], '--pill-fg': color } as React.CSSProperties)
          : ({ '--pill-bg': color } as React.CSSProperties)
      }
    >
      {label}
    </span>
  );
}
