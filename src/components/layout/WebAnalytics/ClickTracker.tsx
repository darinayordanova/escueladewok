'use client';

import { useEffect } from 'react';

import { trackEvent } from '@/lib/analytics/events';

const CLICKABLE = 'a[href], button, [role="button"], summary';
const MAX_LABEL = 80;

/** The visible name of what was clicked: data-track-label, then aria-label, then its text. */
function labelOf(el: HTMLElement): string {
  const text = el.dataset.trackLabel ?? el.getAttribute('aria-label') ?? el.textContent ?? '';
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_LABEL) || el.getAttribute('title') || 'icon';
}

/** Where a link goes, without its query or hash (they can carry private values). */
function targetOf(el: HTMLElement): string {
  if (!(el instanceof HTMLAnchorElement)) return 'button';
  try {
    const url = new URL(el.href, window.location.href);
    if (url.protocol === 'mailto:' || url.protocol === 'tel:') return url.protocol.slice(0, -1);
    if (url.origin !== window.location.origin) return url.host;
    return url.pathname === window.location.pathname && url.hash ? `#${url.hash.slice(1)}` : url.pathname;
  } catch {
    return 'link';
  }
}

/**
 * Tracks every button and link click on the site as one Vercel custom event.
 * - Default: `button_click` with { label, target }.
 * - `data-track="name"` on an element sends that event name instead, with each
 *   `data-track-*` attribute as a property (e.g. data-track-amount="89" → { amount: 89 });
 *   with none, its label is sent.
 * - `data-track="off"` skips the element.
 */
export default function ClickTracker() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>(CLICKABLE);
      if (!el || (el as HTMLButtonElement).disabled) return;
      const name = el.dataset.track;
      if (name === 'off') return;

      if (name) {
        const props: Record<string, string | number> = {};
        for (const [key, value] of Object.entries(el.dataset)) {
          if (!key.startsWith('track') || key === 'track' || value === undefined) continue;
          const prop = key.slice(5, 6).toLowerCase() + key.slice(6);
          props[prop] = value !== '' && !Number.isNaN(Number(value)) ? Number(value) : value;
        }
        if (Object.keys(props).length === 0) props.label = labelOf(el);
        trackEvent(name, props);
        return;
      }

      trackEvent('button_click', { label: labelOf(el), target: targetOf(el) });
    };
    // Capture phase: still counted when a handler stops the click or navigates away
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, []);

  return null;
}
