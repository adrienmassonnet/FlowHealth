'use client';

import { usePathname } from 'next/navigation';

// Ad landing pages (/learn/[slug]) intentionally have no site navigation —
// standard practice to avoid exit paths out of the conversion funnel. Wraps
// the global Header (and optionally other site chrome) so it renders
// everywhere except those pages, without restructuring the route tree.
export default function ChromeVisibility({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/learn/')) return null;
  return <>{children}</>;
}
