import { NextRequest, NextResponse } from 'next/server';
import { db, daysAgo } from '@/lib/support/db';
import { pruneAllClaims } from '@/lib/support/shopify';

// Daily: delete support log rows 3 months after closing, drop old check-log rows,
// and prune Shopify claim entries older than 12 months.
export async function GET(req: NextRequest) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result: Record<string, unknown> = {};
  const client = db();
  if (client) {
    const threeMonths = new Date();
    threeMonths.setMonth(threeMonths.getMonth() - 3);
    const a = await client.from('support_requests').delete({ count: 'exact' }).lt('closed_at', threeMonths.toISOString());
    const b = await client.from('support_check_log').delete({ count: 'exact' }).lt('created_at', daysAgo(31));
    result.requests_deleted = a.count ?? 0;
    result.check_log_deleted = b.count ?? 0;
    if (a.error || b.error) console.error('[support-retention]', a.error?.message, b.error?.message);
  }
  try {
    result.claims_pruned = await pruneAllClaims();
  } catch (err) {
    console.error('[support-retention] claims prune failed', (err as Error).message);
  }
  return NextResponse.json({ ok: true, ...result });
}
