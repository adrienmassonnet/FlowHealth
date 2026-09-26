'use client';

import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReviewRow } from '@/lib/reviews/supabase';
import type { UGCPost } from '@/lib/reviews/mock-ugc';
import { SocialReviewCard } from './SocialReviewCard';
import { SocialUGCCard } from './SocialUGCCard';

type SocialItem = { key: string; kind: 'review'; review: ReviewRow } | { key: string; kind: 'ugc'; post: UGCPost };

// Interleaves UGC posts one every 3 slots (review, review, ugc, review,
// review, ugc, ...) rather than clustering them, so the row reads as one
// mixed social feed instead of "reviews, then some photos at the end".
function interleave(reviews: ReviewRow[], ugcPosts: UGCPost[]): SocialItem[] {
  const items: SocialItem[] = [];
  let ugcIndex = 0;
  reviews.forEach((review, i) => {
    items.push({ key: `review-${review.id}`, kind: 'review', review });
    if ((i + 1) % 2 === 0 && ugcIndex < ugcPosts.length) {
      items.push({ key: `ugc-${ugcPosts[ugcIndex].id}`, kind: 'ugc', post: ugcPosts[ugcIndex] });
      ugcIndex++;
    }
  });
  while (ugcIndex < ugcPosts.length) {
    items.push({ key: `ugc-${ugcPosts[ugcIndex].id}`, kind: 'ugc', post: ugcPosts[ugcIndex] });
    ugcIndex++;
  }
  return items;
}

const arrowClass =
  'shrink-0 w-10 h-10 rounded-full bg-ink/[0.06] border border-ink/10 flex items-center justify-center hover:bg-ink/10 transition-colors duration-200';

export function SocialProofCarousel({ reviews, ugcPosts }: { reviews: ReviewRow[]; ugcPosts: UGCPost[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const items = interleave(reviews, ugcPosts);

  function scroll(direction: 1 | -1) {
    scrollRef.current?.scrollBy({ left: direction * 280, behavior: 'smooth' });
  }

  if (items.length === 0) {
    return <p className="text-sm text-ink/50 text-center py-12">No reviews yet, check back soon.</p>;
  }

  return (
    <div>
      <div
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        {items.map((item) =>
          item.kind === 'review' ? (
            <SocialReviewCard key={item.key} review={item.review} />
          ) : (
            <SocialUGCCard key={item.key} post={item.post} />
          ),
        )}
      </div>

      <div className="flex items-center justify-center gap-5 mt-6">
        <button type="button" onClick={() => scroll(-1)} aria-label="Scroll left" className={arrowClass}>
          <ChevronLeft className="w-4 h-4 text-ink/50" />
        </button>
        <button type="button" onClick={() => scroll(1)} aria-label="Scroll right" className={arrowClass}>
          <ChevronRight className="w-4 h-4 text-ink/50" />
        </button>
      </div>
    </div>
  );
}
