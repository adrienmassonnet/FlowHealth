import { NextRequest, NextResponse } from 'next/server';
import { isRateLimited } from '@/lib/rate-limit';
import { verifyReviewEligibility } from '@/lib/reviews/shopify-verify';
import { buildReviewFormUrl } from '@/lib/reviews/tally';

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    // Strict — this endpoint queries Shopify per request and would let
    // someone enumerate which emails are Flow customers if left open.
    if (await isRateLimited(`reviews-verify:${ip}`, 5, 600)) {
      return NextResponse.json({ eligible: false }, { status: 429 });
    }

    const { email } = (await req.json()) as { email?: string };
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ eligible: false }, { status: 400 });
    }

    const result = await verifyReviewEligibility(email);
    if (!result.eligible || !result.orderId || result.daysSinceOrder === null) {
      // Same generic response whether the email has no orders at all or an
      // order that doesn't qualify (cancelled/refunded) — never disclose
      // which, so this can't be used to probe who is/isn't a customer.
      return NextResponse.json({ eligible: false });
    }

    return NextResponse.json({
      eligible: true,
      redirectUrl: buildReviewFormUrl(email, result.orderId, result.daysSinceOrder),
    });
  } catch (err) {
    console.error('[reviews/verify]', err);
    return NextResponse.json({ eligible: false }, { status: 500 });
  }
}
