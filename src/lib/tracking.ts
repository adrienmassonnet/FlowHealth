'use client';

import posthog from 'posthog-js';

// Cross-destination event helper — ANALYTICS_FRAMEWORK.md §4.
//
// Fires one named event directly to every destination we actually have wired:
// GA4 (via the sitewide gtag.js snippet in layout.tsx), PostHog (posthog-js,
// initialized in instrumentation-client.ts), and the GTM dataLayer (kept for
// any GTM-side tags/Meta Pixel work built later — currently inert on its own
// since no GTM trigger fans `fh_event` out yet). Direct dispatch here means
// call sites don't need to wait on that GTM trigger to exist.
declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    gtag?: (...args: any[]) => void;
  }
}

export type FhEventName =
  | 'product_viewed'
  | 'purchase_option_selected'
  | 'prelaunch_waitlist_joined'
  | 'checkout_started'
  | 'checkout_redirected'
  | 'landing_page_viewed'
  | 'landing_page_blog_card_click'
  | 'landing_page_comparison_view'
  | 'landing_page_cta_click';

function getAnonymousId(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie.match(/(?:^|;\s*)fh_aid=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : undefined;
}

export function pushTrackingEvent(name: FhEventName, properties: Record<string, unknown> = {}) {
  if (typeof window === 'undefined') return;
  const fhProperties = { fh_aid: getAnonymousId(), ...properties };

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: 'fh_event', fh_event_name: name, fh_properties: fhProperties });

  window.gtag?.('event', name, properties);

  posthog.capture(name, fhProperties);
}
