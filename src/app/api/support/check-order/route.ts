import { isIssueType } from '@/lib/support/config';
import { clientIp } from '@/lib/support/http';
import { runOrderCheck } from '@/lib/support/order-check';

// Inline order check. Returns { status, token? } and nothing else about the order.
// A wrong email and a missing order both come back as not_found.
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const issueType = body?.issue_type;
    if (typeof body?.order_number !== 'string' || typeof body?.email !== 'string' || !isIssueType(issueType)) {
      return Response.json({ status: 'not_found' }, { status: 400 });
    }
    const result = await runOrderCheck({
      orderNumber: body.order_number.slice(0, 20),
      email: body.email.slice(0, 254),
      issueType,
      firstName: typeof body.first_name === 'string' ? body.first_name.slice(0, 60) : '',
      ip: clientIp(req),
    });
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[support] check-order error', (err as Error).message);
    return Response.json({ status: 'not_found' }, { status: 500 });
  }
}
