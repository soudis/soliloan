import 'server-only';

import { OfferingRegime } from '@prisma/client';
import { type AltfgOffering, forecastOfferingLimits } from '@/lib/calculations/altfg-limits';
import { loadAltfgInputsUnsafe } from './load-altfg-inputs';

/**
 * The AltFG limits a new or edited Emission would lead to (ADR 0018), counting the Kredite the
 * save will assign to it. A breach of €2M or €5M, or of €250k for an Emission without
 * Infopaket, blocks saving unless the user gives an override reason.
 */
export async function checkOfferingLimitsUnsafe(
  projectId: string,
  candidate: AltfgOffering & { regime: OfferingRegime },
) {
  const today = new Date();
  const { offerings, loans } = await loadAltfgInputsUnsafe(projectId, today, { withoutOffering: true });
  const forecast = forecastOfferingLimits({ offerings, loans, candidate, today });
  const breached =
    forecast.limits.twelveMonths.status === 'exceeded' ||
    forecast.limits.outstanding.status === 'exceeded' ||
    (candidate.regime === OfferingRegime.WITHOUT_INFORMATION_PACKAGE &&
      forecast.limits.informationPackage.status === 'exceeded');
  return { ...forecast, breached };
}
