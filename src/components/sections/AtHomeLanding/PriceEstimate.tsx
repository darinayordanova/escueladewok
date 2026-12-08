'use client';

import { useLocale, useTranslations } from 'next-intl';

import { formatPrice } from '@/lib/format';

import styles from './AtHomeLanding.module.scss';
import { BASE_GUESTS, EXTRA_GUEST_PRICE, type Estimate } from './pricing';

/** The price on the last step (under its "Your price" section title): the minimum, extra guests, the total. */
export default function PriceEstimate({ estimate }: { estimate: Estimate }) {
  const t = useTranslations('atHomePage.booking.form.estimate');
  const locale = useLocale();
  const euros = (amount: number) => formatPrice(amount, 'EUR', locale);

  return (
    <div className={styles.estimate}>
      <dl className={styles.estimateLines}>
        <div>
          <dt>{t('base', { count: BASE_GUESTS })}</dt>
          <dd>{euros(estimate.base)}</dd>
        </div>
        {estimate.extraGuests > 0 && (
          <div>
            <dt>{t('extra', { count: estimate.extraGuests, price: euros(EXTRA_GUEST_PRICE) })}</dt>
            <dd>{euros(estimate.extras)}</dd>
          </div>
        )}
      </dl>
      <p className={styles.estimateTotal}>
        <span>{t('total')}</span>
        <strong>{euros(estimate.total)}</strong>
      </p>
      <p className={styles.estimateNote}>{t('note')}</p>
    </div>
  );
}
