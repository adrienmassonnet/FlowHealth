const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One retry after 1 second on 429 or 5xx (or a network error). */
export async function fetchRetry(url: string, init: RequestInit, timeoutMs = 8000): Promise<Response> {
  const attempt = () => fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  try {
    const res = await attempt();
    if (res.status !== 429 && res.status < 500) return res;
  } catch {
    /* fall through to retry */
  }
  await sleep(1000);
  return attempt();
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  return (fwd?.split(',')[0] ?? req.headers.get('x-real-ip') ?? 'unknown').trim();
}

export function gaClientId(req: Request): string | null {
  const cookie = req.headers.get('cookie') ?? '';
  const m = cookie.match(/(?:^|;\s*)_ga=GA\d\.\d\.(\d+\.\d+)/);
  return m ? m[1] : null;
}
