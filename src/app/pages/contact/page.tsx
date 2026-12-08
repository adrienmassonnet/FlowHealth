'use client';

import { trackEvent } from '@/lib/clarity';
import SupportForm from './support/SupportForm';

const categories = [
  {
    title: 'Customer Support',
    description: 'Questions about your order, delivery, or account: we respond within 24 hours.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="7" r="3" stroke="currentColor" strokeWidth="1.3"/>
        <path d="M4 17c0-3.314 2.686-6 6-6s6 2.686 6 6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    title: 'Feedback & Suggestions',
    description: 'We read everything. Your input directly shapes how Flow evolves.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
        <path d="M10 3L12 7.5L17 8.2L13.5 11.5L14.5 16.5L10 14L5.5 16.5L6.5 11.5L3 8.2L8 7.5L10 3Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    title: 'Press & Media',
    description: 'For editorial requests or press inquiries, reach us at press@flowhealth.com.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
        <rect x="3" y="5" width="14" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.3"/>
        <path d="M3 8h14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
        <path d="M7 12h2M11 12h2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
      </svg>
    ),
  },
];

export default function ContactPage() {
  return (
    <main className="pt-20 bg-white">

      {/* Hero section */}
      <div className="bg-white border-b border-ink/[12.5%]">
        <div className="flow-container pt-6 pb-12 md:py-16">
          <div className="flex flex-col md:grid md:grid-cols-2 md:gap-x-20 md:gap-y-10 gap-8 items-start">

            {/* Heading + description — first on all screens */}
            <div className="order-1 md:col-start-1 md:row-start-1">
              <p className="text-xs tracking-[0.16em] uppercase font-semibold bg-gradient-to-r from-brand to-ink bg-clip-text text-transparent mb-3">Get in touch</p>
              <h1 className="flow-h1 mb-4">
                Contact Us
              </h1>
              <p className="text-sm text-[rgba(30,24,84,0.65)] leading-relaxed max-w-sm">
                Email, call, or fill out the form and we&apos;ll get back to you as soon as possible.
              </p>
            </div>

            {/* Contact links + categories — third on mobile, below heading on desktop */}
            <div className="order-3 md:col-start-1 md:row-start-2">
              <div className="space-y-2 mb-8">
                <a href="mailto:hello@flowhealth.com" onClick={() => trackEvent('contact_email_click')} className="flex items-center gap-2 text-sm text-ink font-medium hover:text-[rgb(30,24,84)] transition-colors">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <rect x="2" y="3.5" width="12" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.2"/>
                    <path d="M2 6l6 4 6-4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
                  </svg>
                  hello@flowhealth.com
                </a>
              </div>

              {/* Support categories */}
              <div className="space-y-4">
                {categories.map((cat) => (
                  <div key={cat.title} className="flex items-start gap-3">
                    <span className="shrink-0 w-8 h-8 rounded-lg bg-ink/[3.9%] border border-ink/[12.5%] flex items-center justify-center text-ink/60 mt-0.5">
                      {cat.icon}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink leading-snug">{cat.title}</p>
                      <p className="text-xs text-[rgba(30,24,84,0.55)] leading-relaxed mt-0.5">{cat.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Form card — second on mobile, right column spanning both rows on desktop */}
            <div className="order-2 md:col-start-2 md:row-start-1 md:row-span-2 bg-white rounded-2xl border border-ink/[12.5%] shadow-[0_4px_32px_rgba(0,0,0,0.06)] p-7 md:p-9">
              <SupportForm />
            </div>

          </div>
        </div>
      </div>

    </main>
  );
}
