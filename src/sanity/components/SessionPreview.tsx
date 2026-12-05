import { CalendarIcon } from '@sanity/icons';
import type { ReactNode } from 'react';
import type { LayoutProps } from 'sanity';

/** Today in Madrid, "YYYY-MM-DD" */
export const madridToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });

/**
 * The icon of a class in the Bookings list. A past class's icon carries `data-past-session`,
 * which PastSessionStyles uses to grey out the whole row. (A preview's title and subtitle
 * must be plain text, and document lists ignore a type's `components.preview`.)
 */
export const sessionIcon = (past: boolean): ReactNode => (past ? <CalendarIcon data-past-session="" /> : <CalendarIcon />);

/** Studio-wide: grey out list rows of classes that have already happened */
export function PastSessionStyles(props: LayoutProps) {
  return (
    <>
      <style>{`[data-testid="default-preview"]:has([data-past-session]) { opacity: 0.45; filter: grayscale(1); }`}</style>
      {props.renderDefault(props)}
    </>
  );
}
