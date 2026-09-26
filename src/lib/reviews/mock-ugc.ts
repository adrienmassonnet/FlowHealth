import type { UGCPost } from '@/lib/content';

export type { UGCPost };

// Local-only placeholder UGC — gated behind USE_MOCK_REVIEWS exactly like
// mock-data.ts (see src/lib/reviews/supabase.ts), and only ever blended in
// when the real source (getUGCPosts() in src/lib/content.ts, backed by the
// `ugcPost` Contentful content type) has zero entries. Reuses existing,
// real, on-brand lifestyle photography already in /public rather than
// fabricating fake "customer" photos — purely to preview the carousel's
// layout before any real UGC has been curated in Contentful.
export const mockUGCPosts: UGCPost[] = [
  {
    id: 'ugc-1',
    imageUrl: '/confident-girl-consume.png',
    caption: 'Morning ritual, sorted.',
    handle: '@ada.wellness',
    order: 1,
  },
  {
    id: 'ugc-2',
    imageUrl: '/zen-place-consume.png',
    caption: 'Found my calm again.',
    handle: '@ruedi.k',
    order: 2,
  },
  {
    id: 'ugc-3',
    imageUrl: '/calm-from-chaos.png',
    caption: 'No more 3pm crash.',
    handle: '@nora.b',
    order: 3,
  },
];
