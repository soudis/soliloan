import 'server-only';

import { OfferingRegime } from '@prisma/client';
import {
  type AltfgOffering,
  forecastOfferingLimits,
  isOfferingOpen,
  offeringHeadroom,
  offeringTestDates,
  tightestForecast,
  tightestHeadroom,
} from '@/lib/calculations/altfg-limits';
import { loadAltfgInputsUnsafe } from './load-altfg-inputs';

/**
 * The AltFG limits a new or edited Emission would lead to on its test days (ADR 0018), counting
 * the Kredite the save will assign to it; the day closest to a limit is reported. A breach of
 * €2M or €5M, or of €250k for an Emission without Infopaket, blocks saving unless the user gives
 * an override reason.
 */
export async function checkOfferingLimitsUnsafe(
  projectId: string,
  candidate: AltfgOffering & { regime: OfferingRegime; name: string },
) {
  const forecasts = await Promise.all(
    offeringTestDates(candidate, new Date()).map(async (asOf) => {
      const { offerings, loans } = await loadAltfgInputsUnsafe(projectId, asOf, { withoutOffering: true });
      return { offerings, ...forecastOfferingLimits({ offerings, loans, candidate, asOf }) };
    }),
  );
  const { offerings, ...forecast } = tightestForecast(forecasts);
  const breached =
    forecast.limits.twelveMonths.status === 'exceeded' ||
    forecast.limits.outstanding.status === 'exceeded' ||
    (candidate.regime === OfferingRegime.WITHOUT_INFORMATION_PACKAGE &&
      forecast.limits.informationPackage.status === 'exceeded');
  const openOfferings = [...offerings.filter((offering) => offering.id !== candidate.id), candidate]
    .filter((offering) => isOfferingOpen(offering, forecast.asOf))
    .map((offering) => ({ name: offering.name, maximumAmount: offering.maximumAmount }));
  return { ...forecast, breached, openOfferings };
}

/** The largest Höchstbetrag a new or edited Emission can have on its test days without breaking a limit (ADR 0018). */
export async function getOfferingHeadroomUnsafe(
  projectId: string,
  candidate: AltfgOffering & { regime: OfferingRegime },
) {
  const headrooms = await Promise.all(
    offeringTestDates(candidate, new Date()).map(async (asOf) => {
      const { offerings, loans } = await loadAltfgInputsUnsafe(projectId, asOf, { withoutOffering: true });
      return offeringHeadroom({ offerings, loans, candidate, asOf });
    }),
  );
  return tightestHeadroom(headrooms);
}
