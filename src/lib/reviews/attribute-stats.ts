// Curated felt-improvement percentages shown on the Our Product page.
//
// NOT a live query — confirmed with Adrien: these refresh only when he
// edits this file and redeploys, not continuously off flow_reviews. Pull
// fresh numbers from the `flow_review_public_stats` Supabase view when
// you're ready to update, then edit the values below by hand.
//
// Keep this claim source separate from ingredient-evidence claims — never
// blend the two into one sentence (per the review system brief).
export interface AttributeStat {
  key: 'energy' | 'focus' | 'clarity' | 'motivation' | 'mood';
  label: string;
  percent: number;
}

// This file ships to production regardless of USE_MOCK_REVIEWS — it's the
// real curated data source, not test data. Keep every percent at 0 until
// Adrien has real numbers to enter; fake attribute stats belong in
// mock-data.ts's mockAttributeStats, gated the same way as every other
// review surface.
export const reviewAttributeStats: {
  updatedAt: string;
  attributes: AttributeStat[];
} = {
  updatedAt: '2026-09-21',
  attributes: [
    { key: 'energy', label: 'reported steadier energy', percent: 0 },
    { key: 'focus', label: 'reported sharper focus', percent: 0 },
    { key: 'clarity', label: 'reported clearer thinking', percent: 0 },
    { key: 'motivation', label: 'reported stronger motivation', percent: 0 },
    { key: 'mood', label: 'reported improved mood', percent: 0 },
  ],
};
