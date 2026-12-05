import { TransferIcon } from '@sanity/icons';
import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { type DocumentActionProps, useClient } from 'sanity';

import { CONFIRMED_SEATS } from '@/lib/bookings/seats';
import { expandOccurrences, formatDate } from '@/lib/courses/timeslots';
import type { Attendee, Course, CourseSession } from '@/types';

/**
 * "Move booking": moves a booking (all of it, or some of its people) to another class.
 *
 * Writes both sessions in one transaction, creating the target session if nobody has booked
 * it yet. The moved booking, and what stays behind after a partial move, get new keys and
 * no reminder-email bookkeeping: the course-session webhook then cancels the reminder queued
 * for the old class, and the next run schedules one for the new class with the right number
 * of people.
 */

// Email bookkeeping belongs to the class it was made for (and to an earlier move)
const EMAIL_FIELDS = [
  'preClassEmailAt',
  'preClassEmailFor',
  'preClassEmailId',
  'postClassEmailAt',
  'postClassEmailId',
  'movedFrom',
  'moveEmailPending',
  'moveEmailAt',
  'moveEmailId',
] as const;

type Booking = Attendee & Record<string, unknown>;
type SessionRow = Pick<CourseSession, '_id' | 'courseSlug' | 'date' | 'startTime'> & { seats: number; hasDraft: boolean };

const newKey = () => crypto.randomUUID();
const label = (date: string) => formatDate(date, 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const peopleText = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;

function fresh(booking: Booking, guests: number): Booking {
  const copy: Booking = { ...booking, _key: newKey(), guests };
  for (const f of EMAIL_FIELDS) delete copy[f];
  return copy;
}

export function MoveBookingAction(props: DocumentActionProps) {
  const [open, setOpen] = useState(false);
  const doc = (props.published ?? props.draft) as CourseSession | null;

  // Unpublished edits: leave the main button to Publish (moving waits until they're published anyway)
  if (props.draft && !open) return null;

  return {
    label: 'Move booking',
    icon: TransferIcon,
    disabled: !doc?.attendees?.length,
    title: doc?.attendees?.length ? 'Move a booking to another class' : 'No bookings to move',
    onHandle: () => setOpen(true),
    dialog: open && {
      type: 'dialog' as const,
      header: 'Move a booking',
      onClose: () => setOpen(false),
      content: <MoveBookingForm sessionId={props.id} onDone={() => setOpen(false)} />,
    },
  };
}

function MoveBookingForm({ sessionId, onDone }: { sessionId: string; onDone: () => void }) {
  const client = useClient({ apiVersion: '2025-01-01' });

  const [source, setSource] = useState<CourseSession | null>(null);
  const [sourceHasDraft, setSourceHasDraft] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [bookingKey, setBookingKey] = useState('');
  const [people, setPeople] = useState(1);
  const [allCourses, setAllCourses] = useState(false);
  const [notify, setNotify] = useState(true);
  const [target, setTarget] = useState(''); // "courseId|date|startTime"
  const [status, setStatus] = useState<'idle' | 'moving' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let live = true;
    Promise.all([
      client.getDocument<CourseSession>(sessionId),
      client.fetch<boolean>(`defined(*[_id == $id][0]._id)`, { id: `drafts.${sessionId}` }),
      client.fetch<Course[]>(
        `*[_type == "course" && !(_id in path("drafts.**"))] { _id, title, slug, duration, maxParticipants, "timeSlots": timeSlots[] { _key, startTime, "dates": dates[] | order(@) } }`,
      ),
      client.fetch<SessionRow[]>(
        `*[_type == "courseSession" && !(_id in path("drafts.**"))] { _id, courseSlug, date, startTime, "seats": ${CONFIRMED_SEATS}, "hasDraft": defined(*[_id == "drafts." + ^._id][0]._id) }`,
      ),
    ])
      .then(([doc, draft, courseList, sessionList]) => {
        if (!live) return;
        setSource(doc ?? null);
        setSourceHasDraft(draft);
        setCourses(courseList);
        setSessions(sessionList);
        const first = doc?.attendees?.find((a) => a.status !== 'cancelled') ?? doc?.attendees?.[0];
        if (first) {
          setBookingKey(first._key);
          setPeople(first.guests ?? 1);
        }
      })
      .catch((err) => live && setLoadError(err instanceof Error ? err.message : String(err)));
    return () => {
      live = false;
    };
  }, [client, sessionId]);

  const booking = source?.attendees?.find((a) => a._key === bookingKey) as Booking | undefined;
  const bookingGuests = booking?.guests ?? 1;

  const options = useMemo(() => {
    if (!source) return [];
    const byKey = new Map(sessions.map((s) => [`${s.courseSlug}|${s.date}|${s.startTime}`, s]));
    return expandOccurrences(courses)
      .filter((o) => allCourses || o.course.slug.current === source.courseSlug)
      .filter((o) => !(o.course.slug.current === source.courseSlug && o.date === source.date && o.startTime === source.startTime))
      .map((o) => {
        const existing = byKey.get(`${o.course.slug.current}|${o.date}|${o.startTime}`);
        const left = o.course.maxParticipants - (existing?.seats ?? 0);
        return { o, existing, left, value: `${o.course._id}|${o.date}|${o.startTime}` };
      });
  }, [source, sessions, courses, allCourses]);

  const chosen = options.find((x) => x.value === target);
  const overCapacity = chosen ? people > chosen.left : false;

  async function move() {
    if (!source || !booking || !chosen) return;
    setStatus('moving');
    try {
      const { o, existing } = chosen;
      const willEmail = notify && Boolean(booking.customerEmail) && booking.status === 'confirmed';
      const moved: Booking = {
        ...fresh(booking, people),
        // Where it came from: shown in the Studio, and used by the "your booking has moved" email
        movedFrom: {
          courseTitle: source.courseTitle,
          courseSlug: source.courseSlug,
          date: source.date,
          startTime: source.startTime,
          stayed: bookingGuests - people,
          movedAt: new Date().toISOString(),
        },
        // The server sends the email (see sendPendingMoveEmails) and clears this
        ...(willEmail ? { moveEmailPending: true } : {}),
      };
      const tx = client.transaction();

      // Out of the old class: all of it, or leave the rest behind as a fresh entry
      tx.patch(source._id, (p) => {
        let patch = p.ifRevisionId((source as CourseSession & { _rev: string })._rev).unset([`attendees[_key == "${booking._key}"]`]);
        if (people < bookingGuests) patch = patch.append('attendees', [fresh(booking, bookingGuests - people)]);
        return patch;
      });

      // Into the new one
      if (existing) {
        tx.patch(existing._id, (p) => p.setIfMissing({ attendees: [] }).append('attendees', [moved]));
      } else {
        tx.create({
          _id: `private.courseSession.${newKey()}`,
          _type: 'courseSession',
          course: { _type: 'reference', _ref: o.course._id },
          courseTitle: o.course.title.en,
          courseSlug: o.course.slug.current,
          date: o.date,
          startTime: o.startTime,
          endTime: o.endTime,
          attendees: [moved],
        });
      }

      await tx.commit();
      const done = `Moved ${peopleText(people)} to ${o.course.title.en}, ${label(o.date)} at ${o.startTime}.`;
      if (!willEmail) {
        setStatus('done');
        setMessage(done);
        return;
      }

      // Send the "your booking has moved" email now (the Studio runs on the site, so this is same-origin)
      setMessage(`${done} Sending the email…`);
      const emailed = await fetch('/api/bookings/move-emails', { method: 'POST' })
        .then((r) => r.json() as Promise<{ sent: number; failed: number }>)
        .catch(() => ({ sent: 0, failed: 1 }));
      setStatus('done');
      setMessage(
        emailed.sent > 0
          ? `${done} ✉️ Email sent to ${booking.customerEmail}.`
          : emailed.failed > 0
            ? `${done} ⚠️ The email could not be sent just now: it will be retried automatically (at the latest with tomorrow's daily emails).`
            : `${done} ✉️ The email to ${booking.customerEmail} is on its way.`, // already picked up by the webhook
      );
    } catch (err) {
      setStatus('error');
      const text = err instanceof Error ? err.message : String(err);
      setMessage(
        /revision/i.test(text)
          ? 'This class changed while the dialog was open (a new booking, maybe). Close it and try again.'
          : `Could not move the booking: ${text}`,
      );
    }
  }

  if (loadError) return <p style={styles.error}>Could not load the classes: {loadError}</p>;
  if (!source) return <p style={styles.muted}>Loading…</p>;

  if (status === 'done') {
    return (
      <div style={styles.stack}>
        <p style={styles.success}>✅ {message}</p>
        <p style={styles.muted}>
          The reminder email follows the booking to its new class.
          {!notify && ' The guest was not emailed about the change: let them know yourself.'}
        </p>
        <div>
          <button type="button" style={styles.primary} onClick={onDone}>
            Close
          </button>
        </div>
      </div>
    );
  }

  const targetHasDraft = chosen?.existing?.hasDraft ?? false;
  const blocked = sourceHasDraft || targetHasDraft;

  return (
    <div style={styles.stack}>
      {sourceHasDraft && (
        <p style={styles.warning}>
          This class has unpublished changes. Publish or discard them first, then move the booking.
        </p>
      )}

      <label style={styles.field}>
        <span style={styles.label}>Booking</span>
        <select
          style={styles.input}
          value={bookingKey}
          onChange={(e) => {
            setBookingKey(e.target.value);
            setPeople(source.attendees?.find((a) => a._key === e.target.value)?.guests ?? 1);
          }}
        >
          {source.attendees?.map((a) => (
            <option key={a._key} value={a._key}>
              {a.customerName || 'Unknown'} · {peopleText(a.guests ?? 1)} · {a.status}
              {a.customerEmail ? ` · ${a.customerEmail}` : ''}
            </option>
          ))}
        </select>
      </label>

      {bookingGuests > 1 && (
        <label style={styles.field}>
          <span style={styles.label}>People to move</span>
          <input
            style={{ ...styles.input, width: 100 }}
            type="number"
            min={1}
            max={bookingGuests}
            value={people}
            onChange={(e) => setPeople(Math.min(bookingGuests, Math.max(1, Number(e.target.value) || 1)))}
          />
          <span style={styles.muted}>
            {people < bookingGuests
              ? `${peopleText(bookingGuests - people)} will stay on ${label(source.date)}.`
              : 'The whole booking moves.'}
          </span>
        </label>
      )}

      <label style={styles.field}>
        <span style={styles.label}>Move to</span>
        <select style={styles.input} value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Choose a class…</option>
          {options.map(({ o, left, value }) => (
            <option key={value} value={value}>
              {label(o.date)} · {o.startTime}
              {allCourses ? ` · ${o.course.title.en}` : ''} · {left > 0 ? `${left} left` : 'full'}
            </option>
          ))}
        </select>
        {!options.length && <span style={styles.muted}>No upcoming dates for this course.</span>}
      </label>

      <label style={styles.checkbox}>
        <input
          type="checkbox"
          checked={allCourses}
          onChange={(e) => {
            setAllCourses(e.target.checked);
            setTarget('');
          }}
        />
        <span>Show other courses too</span>
      </label>

      {booking?.customerEmail && booking.status === 'confirmed' ? (
        <label style={styles.checkbox}>
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          <span>
            Email {booking.customerName?.split(' ')[0] || 'the guest'} the new date ({booking.customerEmail})
          </span>
        </label>
      ) : (
        booking && <p style={styles.muted}>No email is sent: this booking isn&apos;t confirmed or has no email address.</p>
      )}

      {overCapacity && chosen && (
        <p style={styles.warning}>
          Only {Math.max(0, chosen.left)} {chosen.left === 1 ? 'place is' : 'places are'} left in that class: moving{' '}
          {peopleText(people)} puts it over its limit of {chosen.o.course.maxParticipants}. You can still move them.
        </p>
      )}
      {targetHasDraft && (
        <p style={styles.warning}>That class has unpublished changes. Publish or discard them first.</p>
      )}
      {status === 'error' && <p style={styles.error}>{message}</p>}

      <div>
        <button
          type="button"
          style={{ ...styles.primary, opacity: !chosen || blocked || status === 'moving' ? 0.5 : 1 }}
          disabled={!chosen || blocked || status === 'moving'}
          onClick={move}
        >
          {status === 'moving' ? 'Moving…' : overCapacity ? `Move ${peopleText(people)} anyway` : `Move ${peopleText(people)}`}
        </button>
      </div>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  stack: { display: 'flex', flexDirection: 'column', gap: 20, padding: '4px 0 8px', fontSize: 14, lineHeight: 1.5 },
  field: { display: 'flex', flexDirection: 'column', gap: 6 },
  label: { fontWeight: 600, fontSize: 13 },
  input: {
    font: 'inherit',
    padding: '8px 10px',
    borderRadius: 4,
    border: '1px solid var(--card-border-color, #ccc)',
    background: 'var(--card-bg-color, #fff)',
    color: 'inherit',
  },
  checkbox: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' },
  muted: { margin: 0, fontSize: 13, opacity: 0.7 },
  warning: { margin: 0, padding: '10px 12px', borderRadius: 4, background: 'rgba(240, 180, 0, 0.15)' },
  error: { margin: 0, padding: '10px 12px', borderRadius: 4, background: 'rgba(220, 40, 40, 0.12)' },
  success: { margin: 0, fontWeight: 600 },
  primary: {
    font: 'inherit',
    fontWeight: 600,
    padding: '10px 16px',
    border: 0,
    borderRadius: 4,
    background: '#2276fc',
    color: '#fff',
    cursor: 'pointer',
  },
};
