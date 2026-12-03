import { NextResponse } from 'next/server';

import { bearerMatches } from '@/lib/cron-auth';
import { discardStaleImportBatchesUnsafe } from '@/lib/gocardless/discard-stale-import-batches';

export const dynamic = 'force-dynamic';

/** POST /api/cron/bank-import-cleanup: discards Bankimport rows untouched for 30 days (ADR 0015). */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: 'cron secret missing' }, { status: 503 });
  }
  if (!bearerMatches(request.headers.get('authorization'), secret)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const result = await discardStaleImportBatchesUnsafe();
  if (result.batches > 0) {
    console.info('bank import cleanup discarded stale rows', result);
  }
  return NextResponse.json(result);
}
