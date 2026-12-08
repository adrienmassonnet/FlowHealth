import { LIMITS, countryGroup, orderDigits, orderPattern, type IssueType } from './config';
import { hashValue, sealToken, openToken } from './crypto';
import { db, daysAgo, hoursAgo } from './db';
import { sendAlert, sendKlaviyoEvent } from './klaviyo';
import { findOrder, recentClaims, type Claim } from './shopify';
import { validEmailSyntax } from './validate';

export type CheckStatus = 'ok' | 'not_found' | 'limited';

export interface TokenPayload {
  v: 1;
  exp: number;
  email: string;
  on: string; // order number, digits only
  oid: string;
  cid: string | null;
  created: string;
  fulfilment: string;
  items: string[];
  trackUrl: string | null;
  trackNo: string | null;
  carrier: string | null;
  country: string | null;
  claims: Claim[];
}

const MAX_CHECKS_PER_IP_HOUR = 10;
const MAX_FAILS_PER_EMAIL_HOUR = 3;
const MAX_EMAILS_PER_ORDER = 3;

async function count(table: string, filters: (q: any) => any): Promise<number> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const client = db();
  if (!client) return 0; // fail open: counters guard abuse, not correctness
  try {
    const { count: n, error } = await filters(client.from(table).select('id', { count: 'exact', head: true }));
    if (error) throw error;
    return n ?? 0;
  } catch (err) {
    console.error('[support] counter error', (err as Error).message);
    return 0;
  }
}

async function logCheck(row: { kind?: string; result: string; ip: string; email: string; order?: string }) {
  const client = db();
  if (!client) return;
  const { error } = await client.from('support_check_log').insert({
    kind: row.kind ?? 'check',
    result: row.result,
    ip_hash: hashValue(row.ip),
    email_hash: hashValue(row.email),
    order_hash: row.order ? hashValue(row.order) : null,
  });
  if (error) console.error('[support] check log error', error.message);
}

/** One "order not found" email per address per 24 h, so the form can't be used to flood a stranger. */
export async function sendNotFoundEmail(
  email: string, ip: string, firstName: string, issueType: string, orderEntered: string, reason: 'order_not_found' | 'no_account',
): Promise<void> {
  const eh = hashValue(email);
  const sent = await count('support_check_log', (q) => q.eq('kind', 'notify').eq('email_hash', eh).gte('created_at', hoursAgo(24)));
  if (sent > 0) return;
  await logCheck({ kind: 'notify', result: reason, ip, email });
  await sendKlaviyoEvent('Support Order Not Found', { email, first_name: firstName || undefined }, {
    first_name: firstName,
    issue_type: issueType,
    order_number_entered: orderEntered,
    reason,
  });
}

export async function runOrderCheck(input: {
  orderNumber: string; email: string; issueType: IssueType; firstName: string; ip: string;
}): Promise<{ status: CheckStatus; token?: string }> {
  const email = input.email.trim().toLowerCase();
  const digits = orderDigits(input.orderNumber);
  if (!validEmailSyntax(email) || !orderPattern().test(input.orderNumber.trim()) || !digits) {
    return { status: 'not_found' };
  }

  const ih = hashValue(input.ip);
  const eh = hashValue(email);
  const oh = hashValue(digits);

  // Limits first, so a blocked caller never reaches Shopify.
  const ipChecks = await count('support_check_log', (q) => q.eq('kind', 'check').eq('ip_hash', ih).gte('created_at', hoursAgo(1)));
  if (ipChecks >= MAX_CHECKS_PER_IP_HOUR) {
    await logCheck({ result: 'limited', ip: input.ip, email, order: digits });
    return { status: 'limited' };
  }

  const emailFails = await count('support_check_log', (q) => q.eq('kind', 'check').eq('email_hash', eh).eq('result', 'not_found').gte('created_at', hoursAgo(1)));
  if (emailFails >= MAX_FAILS_PER_EMAIL_HOUR) {
    await logCheck({ result: 'limited', ip: input.ip, email, order: digits });
    await sendNotFoundEmail(email, input.ip, input.firstName, input.issueType, `#${digits}`, 'order_not_found');
    return { status: 'limited' };
  }

  // One order number guessed against 3+ different emails: refuse any new email for 30 days.
  const client = db();
  let distinctFails = 0;
  let emailAlreadyOk = false;
  if (client) {
    try {
      const { data } = await client.from('support_check_log').select('email_hash, result')
        .eq('kind', 'check').eq('order_hash', oh).gte('created_at', daysAgo(30));
      const failed = new Set((data ?? []).filter((r) => r.result === 'not_found').map((r) => r.email_hash));
      distinctFails = failed.size;
      emailAlreadyOk = (data ?? []).some((r) => r.result === 'ok' && r.email_hash === eh);
    } catch (err) {
      console.error('[support] order guess check error', (err as Error).message);
    }
  }
  if (distinctFails >= MAX_EMAILS_PER_ORDER && !emailAlreadyOk) {
    await logCheck({ result: 'limited', ip: input.ip, email, order: digits });
    return { status: 'limited' };
  }

  let order;
  try {
    order = await findOrder(digits, email);
  } catch (err) {
    // Shopify unreachable: don't punish the customer or count it as a failed guess.
    console.error('[support] shopify check error', (err as Error).message);
    return { status: 'not_found' };
  }

  if (!order) {
    await logCheck({ result: 'not_found', ip: input.ip, email, order: digits });
    if (distinctFails + 1 === MAX_EMAILS_PER_ORDER && !emailAlreadyOk) {
      await sendAlert('Support Urgent Alert', {
        reason: 'order_guessing',
        detail: `Order #${digits} was tried with ${MAX_EMAILS_PER_ORDER} different emails. It is now refused for new emails for 30 days.`,
      });
    }
    return { status: 'not_found' };
  }

  await logCheck({ result: 'ok', ip: input.ip, email, order: digits });
  const payload: TokenPayload = {
    v: 1,
    exp: Date.now() + LIMITS.tokenTtlMs,
    email,
    on: digits,
    oid: order.orderId,
    cid: order.customerId,
    created: order.createdAt,
    fulfilment: order.fulfilment,
    items: order.items,
    trackUrl: order.trackingUrl,
    trackNo: order.trackingNumber,
    carrier: order.carrier,
    country: order.country,
    claims: recentClaims(order.claims).slice(-10),
  };
  return { status: 'ok', token: sealToken(payload) };
}

/** Token must be intact, unexpired, and match the email (and order number) on the form. */
export function readToken(token: string | null | undefined, email: string, orderNumber?: string): TokenPayload | null {
  if (!token) return null;
  const p = openToken<TokenPayload>(token);
  if (!p || p.v !== 1 || p.exp < Date.now()) return null;
  if (p.email !== email.trim().toLowerCase()) return null;
  if (orderNumber && orderDigits(orderNumber) !== p.on) return null;
  return p;
}

export { countryGroup };
