import 'server-only';

import { type AltfgOffering, forecastOfferingLimits } from '@/lib/calculations/altfg-limits';
import { loadAltfgInputsUnsafe } from './load-altfg-inputs';

/**
 * The AltFG limits a new or edited Emission would lead to (ADR 0018). A breach of €2M or €5M
 * blocks saving unless the user gives an override reason.
 */
export async function checkOfferingLimitsUnsafe(projectId: string, candidate: AltfgOffering) {
  const today = new Date();
  const { offerings, loans } = await loadAltfgInputsUnsafe(projectId, today);
  const forecast = forecastOfferingLimits({ offerings, loans, candidate, today });
  const breached =
    forecast.limits.twelveMonths.status === 'exceeded' || forecast.limits.outstanding.status === 'exceeded';
  return { ...forecast, breached };
}
