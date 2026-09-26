'use client';

import type { CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { T, VARIANTS, staggerContainer } from '@/lib/animation';
import { ReviewCard } from './ReviewCard';
import type { ReviewRow } from '@/lib/reviews/supabase';

// The grid itself is server-rendered data (ReviewsGrid fetches + sorts +
// paginates server-side) — this client wrapper only owns the transition:
// AnimatePresence detects the outgoing page's key disappearing and the
// incoming page's key appearing across a pagination navigation, animating
// a fade+stagger in place of the previous instant swap. mode="wait" keeps
// exit and enter from overlapping, so cards don't visually collide.
export function ReviewsGridAnimated({
  reviews,
  pageKey,
  gridId,
  minHeightBase,
  minHeightSm,
}: {
  reviews: ReviewRow[];
  pageKey: string;
  gridId: string;
  minHeightBase: number;
  minHeightSm: number;
}) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pageKey}
        id={gridId}
        variants={staggerContainer(0.05)}
        initial="hidden"
        animate="visible"
        exit={{ opacity: 0, transition: T.fast }}
        className="grid grid-cols-1 sm:grid-cols-2 gap-5 auto-rows-fr min-h-[var(--reviews-grid-min-h)] sm:min-h-[var(--reviews-grid-min-h-sm)] scroll-mt-24"
        style={{
          '--reviews-grid-min-h': `${minHeightBase}px`,
          '--reviews-grid-min-h-sm': `${minHeightSm}px`,
        } as CSSProperties}
      >
        {reviews.map((review) => (
          <motion.div key={review.id} variants={VARIANTS.fadeUp} transition={T.ui} className="h-full">
            <ReviewCard review={review} clamp />
          </motion.div>
        ))}
      </motion.div>
    </AnimatePresence>
  );
}
