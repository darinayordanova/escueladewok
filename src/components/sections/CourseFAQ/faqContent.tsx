import { Children, isValidElement, type ReactNode } from 'react';

// The class questions themselves live in Sanity: "Course FAQ (defaults)" and each course's
// FAQ (see src/lib/courses/courseFaq.tsx). Plain code (no hooks), so server and client
// components can both import it.

/** Flatten a FAQ answer's JSX into plain text for the FAQPage JSON-LD. */
export function extractText(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join(' ');
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode };
    return Children.toArray(props.children).map(extractText).join(' ');
  }
  return '';
}

export interface FAQItem {
  q: string;
  /** Plain text (wrapped in a paragraph) or markup. Pass text from server components. */
  a: React.ReactNode;
  /** The answer as plain text, for structured data and search. Worked out from `a` when left out. */
  text?: string;
}

/** An answer's plain text: `text` when given, else flattened from its markup. */
export function answerText(item: FAQItem): string {
  return (item.text ?? extractText(item.a)).replace(/\s+/g, ' ').trim();
}

export const FAQ_EMAIL = 'info@woklab.es';
