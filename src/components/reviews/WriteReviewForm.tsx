'use client';

import { useState, type FormEvent } from 'react';

type Status = 'idle' | 'checking' | 'ineligible' | 'error';

// Client-only piece of the review flow: takes an email, asks
// /api/reviews/verify whether it belongs to a real, non-cancelled Flow
// order, and — if so — sends the visitor straight into the same pre-filled
// Tally form the Klaviyo post-purchase email would (src/lib/reviews/tally.ts
// explains why that's the trustworthy part, not this form).
export function WriteReviewForm() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<Status>('idle');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('checking');
    try {
      const res = await fetch('/api/reviews/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { eligible: boolean; redirectUrl?: string };

      if (data.eligible && data.redirectUrl) {
        window.location.href = data.redirectUrl;
        return;
      }
      setStatus('ineligible');
    } catch {
      setStatus('error');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-md space-y-3">
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="The email you ordered with"
          className="flex-1 px-4 py-3 text-sm rounded-xl border border-ink/[12.5%] bg-white text-ink placeholder:text-ink/35 focus:outline-none focus:border-brand transition-colors"
        />
        <button
          type="submit"
          disabled={status === 'checking'}
          className="shrink-0 inline-flex items-center justify-center bg-ink text-white text-xs tracking-[0.1em] uppercase font-semibold px-6 py-3 rounded-full hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {status === 'checking' ? 'Checking…' : 'Continue'}
        </button>
      </div>

      {status === 'ineligible' && (
        <p className="flow-fine text-ink/55">
          We couldn&rsquo;t find a Flow order under that email. Reviews are open to customers who&rsquo;ve
          purchased Flow — double check the email you ordered with, or{' '}
          <a href="/pages/contact" className="text-brand hover:underline">contact us</a> if you think this is a mistake.
        </p>
      )}
      {status === 'error' && (
        <p className="flow-fine text-ink/55">Something went wrong — please try again in a moment.</p>
      )}
    </form>
  );
}
