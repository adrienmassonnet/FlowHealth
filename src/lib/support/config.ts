// Shared constants for the support form. Server and client safe (no secrets).

export const ISSUE_TYPES = [
  'delivery',
  'damaged',
  'reaction',
  'usage',
  'subscription',
  'billing',
  'ritual_partner',
  'presale',
  'feedback',
  'press',
  'other',
] as const;
export type IssueType = (typeof ISSUE_TYPES)[number];

export function isIssueType(v: unknown): v is IssueType {
  return typeof v === 'string' && (ISSUE_TYPES as readonly string[]).includes(v);
}

/** Issues that can't be sent until the inline order check passes. */
export const ORDER_GATED: IssueType[] = ['delivery', 'damaged', 'billing'];
/** Issues where an order number is shown, optional, and checked if given. */
export const ORDER_OPTIONAL: IssueType[] = ['reaction', 'other'];

export function showsOrderField(t: IssueType) {
  return ORDER_GATED.includes(t) || ORDER_OPTIONAL.includes(t);
}

export const PRIORITY: Record<IssueType, 'critical' | 'high' | 'normal' | 'low'> = {
  reaction: 'critical',
  damaged: 'high',
  delivery: 'normal',
  billing: 'normal',
  subscription: 'normal',
  usage: 'low',
  ritual_partner: 'low',
  presale: 'low',
  feedback: 'low',
  press: 'low',
  other: 'low',
};

export const LIMITS = {
  nameMax: 60,
  messageMin: 10,
  messageMax: 1000,
  photosMax: 3,
  photoBytesMax: 10 * 1024 * 1024,
  // Vercel functions reject request bodies above 4.5 MB.
  requestBytesMax: 4_400_000,
  minSecondsOnForm: 3,
  tokenTtlMs: 10 * 60 * 1000,
};

export const DEFAULT_ORDER_PATTERN = '^#?\\d{4,6}$';

/** Resolution tags that count as a claim (money or goods went out, or proof was needed). */
export const RES_TAGS = [
  'res-reship',
  'res-refund',
  'res-discount',
  'res-cancelled',
  'res-info',
  'res-sub-changed',
  'res-code-applied',
  'res-none',
] as const;

export const EU_EEA = new Set([
  'AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU',
  'MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO',
]);

export function countryGroup(code?: string | null): 'ch' | 'eu' | 'other' {
  const c = (code ?? '').toUpperCase();
  if (c === 'CH') return 'ch';
  if (EU_EEA.has(c)) return 'eu';
  return 'other';
}

export function orderPattern(): RegExp {
  try {
    return new RegExp(process.env.ORDER_NUMBER_PATTERN || DEFAULT_ORDER_PATTERN);
  } catch {
    return new RegExp(DEFAULT_ORDER_PATTERN);
  }
}

/** "#1042" / "1042" -> "1042" (digits only). */
export function orderDigits(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}
