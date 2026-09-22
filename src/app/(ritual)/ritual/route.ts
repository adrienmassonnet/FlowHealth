import { readFileSync } from 'fs';
import { join } from 'path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const filePath = join(process.cwd(), 'src/app/(ritual)/ritual/index.html');
  const template = readFileSync(filePath, 'utf-8');
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

  if ((!key || !host) && process.env.NODE_ENV === 'development') {
    const variable = !key ? 'NEXT_PUBLIC_POSTHOG_KEY' : 'NEXT_PUBLIC_POSTHOG_HOST';
    throw new Error(
      `${variable} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${variable} is configured`
    );
  }

  const html = template
    .replace('__POSTHOG_KEY__', key ? JSON.stringify(key) : 'null')
    .replace('__POSTHOG_HOST__', host ? JSON.stringify(host) : 'null');

  return new NextResponse(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
