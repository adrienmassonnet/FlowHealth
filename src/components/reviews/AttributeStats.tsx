import { reviewAttributeStats } from '@/lib/reviews/attribute-stats';

// Curated felt-improvement percentages ("68% reported steadier energy").
// Kept as its own section so this claim source never gets blended into a
// sentence with ingredient-evidence copy, per the review system brief.
export function AttributeStats() {
  return (
    <section className="flow-section--sm bg-surface-alt">
      <div className="flow-container">
        <div className="flow-section-header mb-8 md:mb-12">
          <p className="flow-label">In their words</p>
          <h2 className="flow-h2">What Flow customers feel</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
          {reviewAttributeStats.attributes.map((attr) => (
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
