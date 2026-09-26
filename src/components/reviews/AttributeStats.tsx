import { reviewAttributeStats } from '@/lib/reviews/attribute-stats';
import { USE_MOCK_REVIEWS } from '@/lib/reviews/supabase';
import { mockAttributeStats } from '@/lib/reviews/mock-data';

// Curated felt-improvement percentages ("68% reported steadier energy").
// Kept as its own component so this claim source never gets blended into a
// sentence with ingredient-evidence copy, per the review system brief.
//
// variant="section" (default) — full section with heading, used standalone
//   on the Our Product page.
// variant="compact" — bare vertical list (bar + %), no heading/section
//   wrapper, for nesting inside the PDP reviews summary panel.
export function AttributeStats({ variant = 'section' }: { variant?: 'section' | 'compact' }) {
  const attributes = USE_MOCK_REVIEWS ? mockAttributeStats : reviewAttributeStats.attributes;

  if (variant === 'compact') {
    return (
      <div className="space-y-2">
        {attributes.map((attr) => (
          <div key={attr.key} className="flex items-center gap-3">
            <span className="flow-fine text-ink/65 w-24 shrink-0 capitalize">{attr.key}</span>
            {/* Bar width is the percent itself (0-100 scale), not scaled
                relative to the highest attribute — it must match the number
                printed next to it. */}
            <div className="flex-1 h-2 rounded-full bg-ink/[0.08] overflow-hidden">
              <div className="h-full rounded-full bg-brand" style={{ width: `${attr.percent}%` }} />
            </div>
            <span className="flow-fine text-ink/55 w-10 shrink-0 tabular-nums">{attr.percent}%</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <section className="flow-section--sm bg-surface-alt">
      <div className="flow-container">
        <div className="flow-section-header mb-8 md:mb-12">
          <p className="flow-label">In their words</p>
          <h2 className="flow-h2">What Flow customers feel</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
          {attributes.map((attr) => (
            <div key={attr.key} className="bg-white rounded-lg border border-border-subtle px-4 py-5 text-center">
              <p className="flow-h3 text-brand">{attr.percent}%</p>
              <p className="flow-caption text-ink/55 mt-1">{attr.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
