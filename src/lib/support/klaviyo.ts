import { fetchRetry } from './http';

export interface KlaviyoProfile {
  email: string;
  first_name?: string;
  last_name?: string;
}

/**
 * Sends a Klaviyo event. Profile carries email and names only: this never touches
 * marketing consent. Returns false on failure (callers decide whether that matters).
 */
export async function sendKlaviyoEvent(
  metric: string,
  profile: KlaviyoProfile,
  properties: Record<string, unknown>,
  uniqueId?: string,
): Promise<boolean> {
  const key = process.env.KLAVIYO_PRIVATE_API_KEY;
  if (!key) return false;
  try {
    const res = await fetchRetry('https://a.klaviyo.com/api/events/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        revision: '2024-02-15',
        Authorization: `Klaviyo-API-Key ${key}`,
      },
      body: JSON.stringify({
        data: {
          type: 'event',
          attributes: {
            metric: { data: { type: 'metric', attributes: { name: metric } } },
            profile: { data: { type: 'profile', attributes: profile } },
            properties,
            time: new Date().toISOString(),
            ...(uniqueId ? { unique_id: uniqueId } : {}),
          },
        },
      }),
    });
    if (!res.ok) console.error('[support] klaviyo', metric, res.status);
    return res.ok;
  } catch (err) {
    console.error('[support] klaviyo error', metric, (err as Error).message);
    return false;
  }
}

/** Internal alert to Adrien (urgent reaction, repeat claim, fallback, order-guessing). */
export async function sendAlert(metric: string, properties: Record<string, unknown>): Promise<boolean> {
  const email = process.env.SUPPORT_ALERT_EMAIL;
  if (!email) {
    console.error('[support] SUPPORT_ALERT_EMAIL not set, alert dropped:', metric);
    return false;
  }
  return sendKlaviyoEvent(metric, { email }, properties);
}
