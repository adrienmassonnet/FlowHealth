'use client';

import { useLayoutEffect, useRef, useState } from 'react';

// Shows the review text clamped to 4 lines, but only shows a "Read more"
// toggle when the text actually overflows that clamp — measured via
// scrollHeight vs clientHeight, not guessed from character count (which
// would be wrong for narrow columns / long words / etc).
//
// useLayoutEffect (not useEffect) is load-bearing here: on every pagination
// navigation, up to 6 of these remount at once. useEffect measures *after*
// the browser paints, so all the "Read more" buttons visibly pop in a frame
// late, compounding across every visible card — the actual cause of the
// paginated grid feeling like a jumpy, two-step transition (worse on
// desktop, where more cards are in view at once to pop). useLayoutEffect
// measures and applies the resulting state before that paint.
export function ClampedQuote({ text }: { text: string }) {
  const ref = useRef<HTMLQuoteElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Only relevant while still clamped — once expanded there's nothing to
    // detect, and re-checking on resize keeps it correct if the column
    // width changes (e.g. viewport resize).
    const check = () => {
      if (!expanded) setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [expanded]);

  return (
    <div>
      <blockquote
        ref={ref}
        className={`flow-body text-ink/75 font-medium ${expanded ? '' : 'line-clamp-4'}`}
      >
        &ldquo;{text}&rdquo;
      </blockquote>
      {isOverflowing && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flow-fine font-semibold text-brand hover:underline mt-1"
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  );
}
