import type { ReactNode } from 'react';

// Shared shell for the homepage social carousel — every card (review or
// UGC) is this same phone-screen-shaped frame, so the row reads as one
// consistent social wall rather than two different card types stitched
// together.
export function PhoneCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`relative shrink-0 snap-start w-[220px] sm:w-[260px] aspect-[9/16] rounded-[1.75rem] overflow-hidden shadow-elevated border border-white/20 ${className}`}
    >
      {children}
    </div>
  );
}
