import { NextRequest, NextResponse } from 'next/server';
import { createCheckout } from '@/lib/shopify';
import { getOrCreateAnonymousId } from '@/lib/anonymous-id';
import { captureServerEvent } from '@/lib/posthog-server';

export async function POST(req: NextRequest) {
  const { variantId, quantity } = await req.json();
  const anonymousId = await getOrCreateAnonymousId();
  const url = await createCheckout(variantId, quantity, anonymousId);
  await captureServerEvent(anonymousId, 'checkout_created', {
    variant_id: variantId,
    quantity,
  });
  return NextResponse.json({ url });
}
