'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';

import { Close, Plus } from '@/components/ui/icons';

import styles from './AtHomeLanding.module.scss';
import { PHOTO_MAX_BYTES, PHOTO_MAX_SIDE, PHOTO_QUALITY, PHOTOS_MAX } from './options';

export interface KitchenPhoto {
  id: string;
  /** Shrunk to a JPEG, ready to send */
  blob: Blob;
  /** Object URL for the thumbnail */
  preview: string;
}

/**
 * A phone photo is often 3–6 MB; shrunk to PHOTO_MAX_SIDE as a JPEG it is a few hundred KB, so five
 * fit in one request. Keeps the photo's own rotation (EXIF). Null when the browser can't read it.
 */
async function shrink(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', PHOTO_QUALITY));
    return blob && blob.size <= PHOTO_MAX_BYTES ? blob : null;
  } catch {
    return null;
  }
}

interface KitchenPhotosProps {
  id: string;
  value: KitchenPhoto[];
  onChange: (photos: KitchenPhoto[]) => void;
}

/** Photos of the kitchen: pick several (or take them on a phone), see them as thumbnails, remove any. */
export default function KitchenPhotos({ id, value, onChange }: KitchenPhotosProps) {
  const t = useTranslations('atHomePage.booking.form.photos');
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const hintId = useId();
  const errorId = useId();

  // Free the thumbnails' memory when the form goes away
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  useEffect(() => () => latest.current.forEach((photo) => URL.revokeObjectURL(photo.preview)), []);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const room = PHOTOS_MAX - value.length;
    const picked = [...files].slice(0, room);
    const shrunk = await Promise.all(picked.map(shrink));
    const added = shrunk.flatMap((blob) =>
      blob ? [{ id: crypto.randomUUID(), blob, preview: URL.createObjectURL(blob) }] : [],
    );
    onChange([...value, ...added]);
    setProblem(
      shrunk.some((blob) => !blob)
        ? t('unreadable')
        : files.length > room
          ? t('tooMany', { max: PHOTOS_MAX })
          : null,
    );
    setBusy(false);
    // The same file can be picked again after removing it
    if (inputRef.current) inputRef.current.value = '';
  }

  function remove(photo: KitchenPhoto) {
    URL.revokeObjectURL(photo.preview);
    onChange(value.filter((p) => p.id !== photo.id));
    setProblem(null);
  }

  const message = problem;
  const describedBy = [hintId, message ? errorId : null].filter(Boolean).join(' ');

  return (
    <fieldset className={styles.photos}>
      {/* Under the "Your kitchen" heading, so for screen readers only */}
      <legend className="sr-only">{t('label')}</legend>
      <p id={hintId} className={styles.photosHint}>{t('hint', { max: PHOTOS_MAX })}</p>

      <ul className={styles.photoGrid}>
        {value.map((photo, i) => (
          <li key={photo.id} className={styles.photoThumb}>
            {/* An object URL of the user's own photo: next/image has nothing to optimise here */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.preview} alt={t('thumbAlt', { number: i + 1 })} />
            <button type="button" className={styles.photoRemove} onClick={() => remove(photo)} aria-label={t('remove', { number: i + 1 })}>
              <Close size={14} />
            </button>
          </li>
        ))}
        {value.length < PHOTOS_MAX && (
          <li>
            <label className={[styles.photoAdd, message ? styles.photoAddError : ''].filter(Boolean).join(' ')} aria-busy={busy}>
              <input
                ref={inputRef}
                id={id}
                type="file"
                accept="image/*"
                multiple
                className={styles.photoInput}
                onChange={(e) => add(e.target.files)}
                aria-describedby={describedBy}
                disabled={busy}
              />
              <Plus size={22} />
              <span>{busy ? t('adding') : value.length ? t('addMore') : t('add')}</span>
            </label>
          </li>
        )}
      </ul>
      {message && <p id={errorId} className={styles.fieldError} role="alert">{message}</p>}
    </fieldset>
  );
}
