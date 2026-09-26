import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getFirstProductHandle } from '@/lib/shopify';
import { ReviewsGrid } from '@/components/reviews/ReviewsGrid';
import { ReviewsSummaryPanel } from '@/components/reviews/ReviewsSummaryPanel';
import { WriteReviewForm } from '@/components/reviews/WriteReviewForm';

export const metadata: Metadata = {
  title: 'Reviews',
  description: 'See what Flow customers say about their experience with Flow.',
};

const BASE_PATH = '/pages/reviews';

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ rating?: string; page?: string }>;
}) {
  const [{ rating: ratingParam, page: pageParam }, productHandle] = await Promise.all([
    searchParams,
    getFirstProductHandle(),
  ]);
  const ratingFilter = ratingParam ? Number(ratingParam) : undefined;
  const validRatingFilter = ratingFilter && ratingFilter >= 1 && ratingFilter <= 5 ? ratingFilter : undefined;
  const currentPage = pageParam ? Math.max(1, Number(pageParam) || 1) : 1;

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden h-[420px] md:h-[520px] flex items-end">
        <Image
          src="/hero-lifestyle.png"
          alt="A Flow customer starting their morning"
          fill
          priority
          className="object-cover object-[center_30%]"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="relative z-10 flow-container pb-10 md:pb-14 w-full">
          <div className="max-w-2xl">
            <p className="text-xs tracking-[0.16em] uppercase font-semibold text-white/80 mb-4">
              Reviews
            </p>
            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold tracking-[-0.03em] leading-[1.0] mb-3 md:mb-5 text-white">
              What people say<br />about Flow
            </h1>
            <p className="text-sm text-white/80 leading-[1.7] max-w-md">
              Real experiences from people who made Flow part of their daily routine.
            </p>
          </div>
        </div>
      </section>

      {/* Summary + reviews grid */}
      <section className="bg-ink/[3.1%]" id="section-reviews">
        <div className="flow-container py-10 md:py-16">
          <p className="flow-body text-ink/70 max-w-2xl mb-10 md:mb-14">
            Flow thrives because of the people who use it. Every review shapes how we build — the
            honest feedback behind each rating is what pushes us toward real results, and toward a
            healthier future, together.
          </p>
          <div className="pb-10 md:pb-14 mb-10 md:mb-14 border-b border-border-subtle">
            <ReviewsSummaryPanel basePath={BASE_PATH} activeRating={validRatingFilter} />
          </div>
          <ReviewsGrid
            pageSize={6}
            page={currentPage}
            rating={validRatingFilter}
            basePath={BASE_PATH}
          />
        </div>
      </section>

      {/* Write a review + CTA — two matching cards, side by side */}
      <section className="bg-white border-t border-ink/[12.5%]">
        <div className="flow-container py-16 md:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-ink/[3.1%] rounded-2xl p-8 md:p-10 flex flex-col">
              <p className="flow-label mb-2">Already a customer?</p>
              <h2 className="flow-h2 mb-2">Tell us how it&rsquo;s going.</h2>
              <p className="flow-body text-ink/65 mb-6">
                Enter the email you ordered with — we&rsquo;ll take you straight to the review form.
              </p>
              <WriteReviewForm />
            </div>

            <div className="relative overflow-hidden rounded-2xl p-8 md:p-10 flex flex-col justify-center min-h-[320px]">
              <Image
                src="/sunrise-consume.png"
                alt="A calm morning moment with Flow"
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-black/10" />
              <div className="relative z-10">
                <p className="text-xs tracking-[0.16em] uppercase text-white/70 font-medium mb-3">
                  Ready to experience it yourself?
                </p>
                <p className="text-2xl md:text-3xl font-semibold tracking-[-0.02em] text-white leading-snug mb-6">
                  Join the people who made Flow part of their morning.
                </p>
                <Link
                  href={`/products/${productHandle ?? 'flow'}`}
                  className="self-start inline-flex items-center gap-2 bg-white text-ink text-xs tracking-[0.1em] uppercase font-semibold px-7 py-4 rounded-full hover:bg-[rgb(30,24,84)] hover:text-white transition-colors"
                >
                  Get Flow
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
