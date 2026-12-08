import { endOfDay, startOfDay } from 'date-fns';

export type OfferingPhase = 'planned' | 'open' | 'ended';

export function offeringPhase(
  offering: { offerStart: Date; offerEnd: Date | null },
  today = new Date(),
): OfferingPhase {
  if (startOfDay(offering.offerStart) > today) return 'planned';
  if (offering.offerEnd && endOfDay(offering.offerEnd) < today) return 'ended';
  return 'open';
}
