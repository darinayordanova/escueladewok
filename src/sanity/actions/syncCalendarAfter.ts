import type { DocumentActionComponent, DocumentActionProps } from 'sanity';

/**
 * Wraps a course's Publish, Unpublish and Delete: after the action, ask the site to resync the
 * bookings Google Calendar (dates added or removed, colour or title changed). The action's
 * write takes a moment to land, so it asks twice: soon, and once more a little later.
 */
const ask = () => fetch('/api/calendar/sync', { method: 'POST' }).catch(() => undefined);

export function syncCalendarAfter(action: DocumentActionComponent): DocumentActionComponent {
  const Wrapped = (props: DocumentActionProps) => {
    const result = action(props);
    if (!result?.onHandle) return result;
    const original = result.onHandle;
    return {
      ...result,
      onHandle: () => {
        original();
        setTimeout(ask, 3_000);
        setTimeout(ask, 15_000);
      },
    };
  };
  // Keep the action recognisable to the Studio (e.g. Publish's keyboard shortcut)
  return Object.assign(Wrapped, { action: action.action, displayName: `${action.displayName ?? 'Action'}WithCalendarSync` });
}
