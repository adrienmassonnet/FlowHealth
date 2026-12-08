import { fetchRetry } from './http';

/** GA4 Measurement Protocol. Never pass names, emails, order numbers or message text. */
export async function sendGa4Event(
  name: string,
  params: Record<string, string | number | boolean>,
  clientId: string | null,
): Promise<void> {
  const id = process.env.GA4_MEASUREMENT_ID;
  const secret = process.env.GA4_API_SECRET;
  if (!id || !secret) return;
  try {
    await fetchRetry(
      `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(id)}&api_secret=${encodeURIComponent(secret)}`,
      {
        method: 'POST',
        body: JSON.stringify({
          client_id: clientId ?? `support.${Date.now()}`,
          events: [{ name, params }],
        }),
      },
    );
  } catch (err) {
    console.error('[support] ga4 mp error', (err as Error).message);
  }
}
