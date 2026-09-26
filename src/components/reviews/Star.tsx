export function StarIcon({ size = 12, opacity = 0.75 }: { size?: number; opacity?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none">
      <path
        d="M6 1L7.4 4.3L11 4.7L8.5 7.1L9.2 11L6 9.2L2.8 11L3.5 7.1L1 4.7L4.6 4.3L6 1Z"
        fill="var(--color-ink)"
        fillOpacity={opacity}
      />
    </svg>
  );
}

// Whole-star rating (individual reviews are always an integer 1-5).
export function Stars({ rating, size = 12 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <StarIcon key={i} size={size} opacity={i < rating ? 0.75 : 0.15} />
      ))}
    </div>
  );
}

// Fractional rating (the aggregate average, e.g. 4.5 -> 4 full + 1 half
// star) — each star clips its own filled copy independently (rather than
// clipping one row of 5 as a single block), so there's no cross-star gap
// misalignment: star i is filled by clamp(rating - i, 0, 1).
export function FractionalStars({ rating, size = 16 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => {
        const fillPercent = Math.max(0, Math.min(1, rating - i)) * 100;
        return (
          <div key={i} className="relative shrink-0" style={{ width: size, height: size }}>
            <StarIcon size={size} opacity={0.15} />
            <div className="absolute inset-0 overflow-hidden" style={{ width: `${fillPercent}%` }}>
              <StarIcon size={size} opacity={0.75} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
