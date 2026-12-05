'use client';

import type { OfferingRegime } from '@prisma/client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { isValid } from 'date-fns';
import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';
import { getOfferingHeadroomAction } from '@/actions/offerings';
import type { OfferingFormClientData } from '@/lib/schemas/offering';
import { cn, formatCurrency, NumberParser } from '@/lib/utils';

const parser = new NumberParser('de-DE');

/**
 * The largest Höchstbetrag the Emission can have without breaking an AltFG limit (ADR 0018),
 * reloaded when the Angebotszeitraum or the regime changes. The line keeps its place while loading.
 */
export function OfferingHeadroomHint({ projectId, offeringId }: { projectId: string; offeringId?: string }) {
  const t = useTranslations('dashboard.offerings.form.headroom');
  const form = useFormContext<OfferingFormClientData>();
  const offerStartValue = form.watch('offerStart');
  const offerEndValue = form.watch('offerEnd');
  const regime = form.watch('regime') as OfferingRegime;
  const isPreferred = form.watch('isPreferred') === true;
  const maximumAmount = parser.parse(String(form.watch('maximumAmount') ?? ''));

  const offerStart = offerStartValue ? new Date(offerStartValue) : null;
  const offerEnd = offerEndValue ? new Date(offerEndValue) : null;
  const ready = !!offerStart && isValid(offerStart) && (!offerEnd || isValid(offerEnd));

  const { data, isFetching } = useQuery({
    queryKey: [
      'offeringHeadroom',
      projectId,
      offeringId,
      offerStart?.toISOString(),
      offerEnd?.toISOString(),
      regime,
      isPreferred,
    ],
    queryFn: async () => {
      if (!offerStart) return null;
      const result = await getOfferingHeadroomAction({
        projectId,
        offeringId: offeringId ?? null,
        offerStart,
        offerEnd,
        regime,
        isPreferred,
      });
      if (result?.serverError) throw new Error(result.serverError);
      return result?.data ?? null;
    },
    enabled: ready,
    placeholderData: keepPreviousData,
  });

  const above = !!data && maximumAmount != null && Number.isFinite(maximumAmount) && maximumAmount > data.maximumAmount;

  return (
    <p
      className={cn(
        'min-h-5 text-sm transition-opacity',
        above ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground',
        isFetching && 'opacity-60',
      )}
      aria-busy={isFetching}
      aria-live="polite"
    >
      {data &&
        t(above ? 'above' : 'available', {
          maximum: formatCurrency(data.maximumAmount),
          limitedBy: data.limitedBy,
          twelveMonths: formatCurrency(data.byLimit.twelveMonths),
          outstanding: formatCurrency(data.byLimit.outstanding),
        })}
    </p>
  );
}
