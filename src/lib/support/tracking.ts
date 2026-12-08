'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
// Browser-side support tracking. GA4 events go through dataLayer (GTM-N3CRPDLV);
// Clarity gets a tag and two events. Never pass names, emails, order numbers or message text.

type Params = Record<string, string | number | boolean>;

export function pushSupportEvent(event: string, params: Params = {}) {
  if (typeof window === 'undefined') return;
  const w = window as any;
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event, ...params });
}

export function clarityEvent(name: string) {
  (window as any).clarity?.('event', name);
}

export function claritySet(key: string, value: string) {
  (window as any).clarity?.('set', key, value);
}
