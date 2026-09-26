'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// Same visual language as the site's other carousel navigation
// (TestimonialCarousel + CarouselDots: circular chevron buttons flanking a
// dot row, active dot as a wider pill). Client-side (useRouter + a real
// pending state) rather than plain <Link>s: with plain links the RSC swap
// happened with zero visual acknowledgement — no indication a click landed
// before new content appeared, which read as an abrupt, unannounced jump
// rather than a transition. Dimming + disabling the controls during
// isPending gives that missing "this is happening" feedback.
function pageHref(basePath: string, page: number, rating?: number): string {
  const params = new URLSearchParams();
  if (rating) params.set('rating', String(rating));
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function ReviewsPagination({
  basePath,
  page,
  totalPages,
  rating,
}: {
  basePath: string;
  page: number;
  totalPages: number;
  rating?: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (totalPages <= 1) return null;

  function go(targetPage: number) {
    startTransition(() => {
      router.push(pageHref(basePath, targetPage, rating), { scroll: false });
    });
  }

  const arrowClass =
    'w-10 h-10 rounded-full bg-ink/[0.06] border border-ink/10 flex items-center justify-center transition-colors duration-200';

  return (
    <div
      className={`flex items-center justify-center gap-5 pt-8 transition-opacity duration-200 ${
        isPending ? 'opacity-50 pointer-events-none' : ''
      }`}
      aria-busy={isPending}
    >
      <button
        type="button"
        onClick={() => go(page - 1)}
        disabled={page <= 1}
        aria-label="Previous reviews"
        className={`${arrowClass} ${page <= 1 ? 'opacity-40' : 'hover:bg-ink/10'}`}
      >
        <ChevronLeft className="w-4 h-4 text-ink/50" />
      </button>

      {/* Dot row matches CarouselDots' look, but caps out past ~10 pages
          (hundreds of reviews would mean hundreds of dots) — falls back to
          the same "Page X of Y" text the arrows already imply. */}
      {totalPages <= 10 ? (
        <div className="flex items-center gap-2">
          {Array.from({ length: totalPages }).map((_, i) => {
            const isActive = i + 1 === page;
            return (
              <button
                type="button"
                key={i}
                onClick={() => go(i + 1)}
                aria-label={`Go to page ${i + 1}`}
                aria-current={isActive ? 'true' : undefined}
                className={`rounded-full transition-all duration-300 ${
                  isActive ? 'w-4 h-1.5 bg-ink/60' : 'w-1.5 h-1.5 bg-ink/20 hover:bg-ink/40'
                }`}
              />
            );
          })}
        </div>
      ) : (
        <span className="flow-fine text-ink/55 tabular-nums">
          Page {page} of {totalPages}
        </span>
      )}

      <button
        type="button"
        onClick={() => go(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next reviews"
        className={`${arrowClass} ${page >= totalPages ? 'opacity-40' : 'hover:bg-ink/10'}`}
      >
        <ChevronRight className="w-4 h-4 text-ink/50" />
      </button>
    </div>
  );
}
