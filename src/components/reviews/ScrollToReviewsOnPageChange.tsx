'use client';

import { useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';

// Pagination links use scroll={false} (a plain jump-to-page-top on every
// click was worse — see ReviewsPagination) so nothing scrolls automatically.
// On mobile that means clicking Next while scrolled down leaves the new
// page's first review off-screen, below wherever the click happened. This
// smooth-scrolls the reviews grid into view whenever ?page= changes, mobile
// only — desktop's summary panel + grid are usually both in view already,
// so it isn't needed there.
export function ScrollToReviewsOnPageChange({ targetId }: { targetId: string }) {
  const searchParams = useSearchParams();
  const page = searchParams.get('page');
  const isFirstRender = useRef(true);

  useEffect(() => {
    // Skip the initial mount — only scroll on an actual page change, never
    // on first load of the page.
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (typeof window === 'undefined' || window.innerWidth >= 640) return;
    document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  return null;
}
