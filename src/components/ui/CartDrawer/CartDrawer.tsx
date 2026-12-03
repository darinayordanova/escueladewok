'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import CheckoutOptIn from '@/components/sections/NewsletterForm/CheckoutOptIn';
import Button from '@/components/ui/Button/Button';
import { Close } from '@/components/ui/icons';
import Stepper from '@/components/ui/Stepper/Stepper';
import { cartKey, useCart } from '@/context/CartContext';
import { localizePath } from '@/i18n/localizedPaths';
import { Link } from '@/i18n/navigation';
import { trackEvent } from '@/lib/analytics/events';
import { trackPixel } from '@/lib/analytics/metaPixel';
import { lockScroll } from '@/lib/scrollLock';
import type { CartItem } from '@/types';

import styles from './CartDrawer.module.scss';

export default function CartDrawer() {
  const t = useTranslations('cart');
  const tA11y = useTranslations('common.a11y');
  const { items, isOpen, closeCart, removeItem, updateQuantity, totalPrice, clearCart } = useCart();
  const [checkoutStatus, setCheckoutStatus] = useState<'idle' | 'loading'>('idle');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Trap focus + close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeCart(); };
    document.addEventListener('keydown', onKey);
    const unlock = lockScroll();
    return () => {
      document.removeEventListener('keydown', onKey);
      unlock();
    };
  }, [isOpen, closeCart]);

  async function handleCheckout() {
    if (items.length === 0) return;
    setCheckoutStatus('loading');
    trackPixel('InitiateCheckout', {
      content_ids: items.map((item) => item.courseSlug),
      content_type: 'product',
      value: totalPrice,
      currency: items[0].currency,
      num_items: items.reduce((n, item) => n + item.quantity, 0),
    });
    trackEvent('checkout_start', { type: 'cart', amount: totalPrice });
    setCheckoutError(null);
    try {
      const locale = document.documentElement.lang || 'en';
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((item) => ({
            courseId: item.courseId,
            courseSlug: item.courseSlug,
            courseTitle: item.courseTitle,
            date: item.date,
            startTime: item.startTime,
            endTime: item.endTime,
            duration: item.duration,
            price: item.price,
            currency: item.currency,
            maxParticipants: item.maxParticipants,
            quantity: item.quantity,
          })),
          locale,
          newsletter: newsletterOptIn,
          cancelPath: `/${locale}${localizePath('/courses', locale)}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckoutError(
          data.code === 'booking_closed'
            ? t('errorBookingClosed', { course: data.courseTitle })
            : data.code === 'sold_out'
              ? t('errorSoldOut', { course: data.courseTitle })
              : t('errorGeneric'),
        );
        setCheckoutStatus('idle');
        return;
      }
      clearCart();
      window.location.href = data.url;
    } catch {
      setCheckoutError(t('errorGeneric'));
      setCheckoutStatus('idle');
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className={`${styles.backdrop} ${isOpen ? styles.backdropVisible : ''}`}
        onClick={closeCart}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className={`${styles.panel} ${isOpen ? styles.panelOpen : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={t('title')}
      >
        <div className={styles.header}>
          <h2 className={styles.title}>{t('title')}</h2>
          <button type="button" className={styles.close} onClick={closeCart} aria-label={tA11y('closeCart')}>
            <Close size={20} />
          </button>
        </div>

        {items.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyText}>{t('empty')}</p>
            <Link href="/courses" onClick={closeCart} className="color-primary font-semibold">
              {t('browseCourses')}
            </Link>
          </div>
        ) : (
          <>
            <ul className={styles.list}>
              {items.map((item) => (
                <CartItemRow
                  key={cartKey(item)}
                  item={item}
                  onQuantityChange={(q) => updateQuantity(cartKey(item), q)}
                  onRemove={() => removeItem(cartKey(item))}
                />
              ))}
            </ul>

            <div className={styles.footer}>
              <div className={styles.total}>
                <span className={styles.totalLabel}>{t('total')}</span>
                <span className={styles.totalPrice}>{totalPrice.toFixed(2)} EUR</span>
              </div>
              {checkoutError && (
                <p className={styles.error} role="alert">{checkoutError}</p>
              )}
              <Button
                onClick={handleCheckout}
                disabled={checkoutStatus === 'loading'}
                style={{ width: '100%' }}
              >
                {checkoutStatus === 'loading' ? t('processing') : t('checkout')}
              </Button>
              <CheckoutOptIn checked={newsletterOptIn} onChange={setNewsletterOptIn} />
            </div>
          </>
        )}
      </div>
    </>
  );
}

function CartItemRow({
  item,
  onQuantityChange,
  onRemove,
}: {
  item: CartItem;
  onQuantityChange: (q: number) => void;
  onRemove: () => void;
}) {
  const t = useTranslations('cart');

  return (
    <li className={styles.item}>
      <div className={styles.itemInfo}>
        <p className={styles.itemTitle}>{item.courseTitle}</p>
        <p className={styles.itemMeta}>
          {item.date} · {item.startTime}–{item.endTime}
        </p>
        <p className={styles.itemPrice}>
          {item.price} EUR × {item.quantity} = <strong>{(item.price * item.quantity).toFixed(2)} EUR</strong>
        </p>
      </div>
      <div className={styles.itemActions}>
        <Stepper
          value={item.quantity}
          onChange={onQuantityChange}
          min={1}
          max={item.maxParticipants}
          label={t('quantity')}
        />
        <button type="button" className={styles.removeBtn} onClick={onRemove} aria-label={t('remove')}>
          <Close size={14} />
        </button>
      </div>
    </li>
  );
}
