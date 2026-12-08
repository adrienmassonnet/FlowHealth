import {
  LIMITS, PRIORITY, countryGroup, isIssueType, orderDigits, orderPattern,
  type IssueType, ORDER_GATED,
} from '@/lib/support/config';
import { hashValue } from '@/lib/support/crypto';
import { db, daysAgo, hoursAgo } from '@/lib/support/db';
import { addCustomerMessage, addInternalNote, createTicket, ticketUrl, uploadAttachment, type Attachment } from '@/lib/support/gorgias';
import { sendGa4Event } from '@/lib/support/ga4-server';
import { captureServerEvent } from '@/lib/ritual/posthog';
import { clientIp, gaClientId } from '@/lib/support/http';
import { sendAlert, sendKlaviyoEvent } from '@/lib/support/klaviyo';
import { readToken, sendNotFoundEmail, type TokenPayload } from '@/lib/support/order-check';
import { findCustomerByEmail, recentClaims, type Claim } from '@/lib/support/shopify';
import { t } from '@/lib/support/support-form.i18n';
import {
  hasMx, isDisposable, sniffImage, stripJpegMetadata, validateFields, type ParsedFields,
} from '@/lib/support/validate';
import { getSubscriptionByEmail } from '@/lib/shopify-subscriptions';

export const maxDuration = 30;

const REPEAT_CLAIM_ISSUES: IssueType[] = ['damaged', 'delivery', 'billing', 'other'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const clean = (v: FormDataEntryValue | null, max: number) =>
  (typeof v === 'string' ? v : '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);

function fail(error: string, status: number, extra: Record<string, unknown> = {}) {
  return Response.json({ ok: false, error, ...extra }, { status });
}

async function recentCount(column: 'email_hash' | 'ip_hash', hash: string, since: string): Promise<number> {
  const client = db();
  if (!client) return 0;
  try {
    const { count } = await client.from('support_requests').select('id', { count: 'exact', head: true })
      .eq(column, hash).gte('created_at', since);
    return count ?? 0;
  } catch {
    return 0;
  }
}

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail('validation', 400);
  }

  const issueRaw = clean(form.get('issue_type'), 30);
  if (!isIssueType(issueRaw)) return fail('validation', 400, { fields: ['issue_type'] });
  const issue: IssueType = issueRaw;

  const fields: ParsedFields = {
    issue_type: issue,
    first_name: clean(form.get('first_name'), LIMITS.nameMax),
    last_name: clean(form.get('last_name'), LIMITS.nameMax),
    email: clean(form.get('email'), 254).toLowerCase(),
    order_number: clean(form.get('order_number'), 20),
    phone: clean(form.get('phone'), 30),
    message: clean(form.get('message'), LIMITS.messageMax + 1),
  };
  const submissionId = clean(form.get('submission_id'), 40);
  const token = clean(form.get('token'), 4000);

  // Bot signals: honeypot filled, or sent faster than a person could. Fake success, create nothing.
  const loadedAt = Number(clean(form.get('loaded_at'), 20));
  const tooFast = !Number.isFinite(loadedAt) || Date.now() - loadedAt < LIMITS.minSecondsOnForm * 1000;
  if (clean(form.get('company'), 100) || tooFast) {
    return Response.json({ ok: true, ref: String(100000 + Math.floor(Math.random() * 899999)), customer_status: 'not-customer', country_group: 'other', duplicate: false });
  }

  const bad = validateFields(fields);
  if (!UUID_RE.test(submissionId)) bad.push('submission_id');
  if (fields.order_number && !orderPattern().test(fields.order_number)) bad.push('order_number');
  if (ORDER_GATED.includes(issue) && !fields.order_number) bad.push('order_number');
  if (bad.length) return fail('validation', 400, { fields: bad });

  if (issue !== 'reaction' && isDisposable(fields.email)) return fail('email_disposable', 422, { block_reason: 'disposable_email' });
  if (!(await hasMx(fields.email))) return fail('email', 422);

  const client = db();
  const ip = clientIp(req);
  const emailHash = hashValue(fields.email);
  const ipHash = hashValue(ip);
  const orderDigit = fields.order_number ? orderDigits(fields.order_number) : '';
  const orderHash = orderDigit ? hashValue(orderDigit) : null;
  const gaId = gaClientId(req);

  // A double-click or retry with the same submission id never makes a second ticket.
  if (client) {
    const { data: prior } = await client.from('support_requests').select('ref').eq('submission_id', submissionId).maybeSingle();
    if (prior) return Response.json({ ok: true, ref: prior.ref, customer_status: 'customer', country_group: 'other', duplicate: true });
  }

  // Rate limits (an unwanted reaction is never blocked).
  if (issue !== 'reaction') {
    const [byEmail, byIp] = await Promise.all([
      recentCount('email_hash', emailHash, hoursAgo(24)),
      recentCount('ip_hash', ipHash, hoursAgo(1)),
    ]);
    if (byEmail >= 3 || byIp >= 5) return fail('rate_limited', 429, { block_reason: 'rate_limited' });
  }

  // Order verification. Gated issues can't skip the inline check.
  const verified: TokenPayload | null = readToken(token, fields.email, fields.order_number || undefined);
  const needsToken = ORDER_GATED.includes(issue) || (issue === 'other' && !!fields.order_number);
  if (needsToken && !verified) return fail('check_required', 403);

  // Subscription questions need an actual subscription on that email.
  if (issue === 'subscription') {
    let hasSub = true; // fail open if Shopify is unreachable
    try {
      hasSub = !!(await getSubscriptionByEmail(fields.email));
    } catch (err) {
      console.error('[support] subscription lookup error', (err as Error).message);
    }
    if (!hasSub) {
      await sendNotFoundEmail(fields.email, ip, fields.first_name, issue, '', 'no_account');
      return fail('no_account', 404, { block_reason: 'no_account' });
    }
  }

  // Customer context: from the verified order, otherwise a lookup by email.
  let customerStatus: 'customer' | 'not-customer' = verified ? 'customer' : 'not-customer';
  let country: string | null = verified?.country ?? null;
  let claims: Claim[] = verified?.claims ?? [];
  if (!verified) {
    try {
      const c = await findCustomerByEmail(fields.email);
      if (c) {
        customerStatus = 'customer';
        country = c.country;
        claims = c.claims;
      }
    } catch (err) {
      console.error('[support] customer lookup error', (err as Error).message);
    }
  }
  const group = countryGroup(country);
  const countedClaims = recentClaims(claims).filter((c) => c.counted);
  const isRepeat = REPEAT_CLAIM_ISSUES.includes(issue) && countedClaims.length > 0;

  const customerName = `${fields.first_name} ${fields.last_name}`;
  const orderLabel = verified ? `#${verified.on}` : '';
  const fullName = customerName;

  // Duplicate: same order, same issue, ticket still open in the last 30 days.
  if (client && orderHash) {
    const { data: open } = await client.from('support_requests').select('ref, gorgias_ticket_id')
      .eq('order_hash', orderHash).eq('issue_type', issue).eq('status', 'open')
      .not('gorgias_ticket_id', 'is', null).gte('created_at', daysAgo(30)).limit(1);
    const existing = open?.[0];
    if (existing?.gorgias_ticket_id) {
      try {
        await addCustomerMessage(existing.gorgias_ticket_id, fields.email, fullName, fields.message);
        await client.from('support_requests').insert({
          submission_id: submissionId, issue_type: issue, ref: existing.ref, gorgias_ticket_id: existing.gorgias_ticket_id,
          email_hash: emailHash, ip_hash: ipHash, order_hash: orderHash, ga_client_id: gaId, status: 'open',
        });
        return Response.json({ ok: true, ref: existing.ref, customer_status: customerStatus, country_group: group, duplicate: true });
      } catch (err) {
        console.error('[support] duplicate append failed, creating a new ticket', (err as Error).message);
      }
    }
  }

  // Photos: real file type, size, EXIF stripped, straight to Gorgias.
  const files = form.getAll('photos').filter((f): f is File => typeof f !== 'string' && f.size > 0);
  if (issue === 'damaged' && files.length < 1) return fail('validation', 400, { fields: ['photos'] });
  if (files.length > LIMITS.photosMax) return fail('validation', 400, { fields: ['photos'] });
  const prepared: Array<{ name: string; type: string; data: Buffer }> = [];
  let totalBytes = 0;
  for (const [i, f] of files.entries()) {
    if (f.size > LIMITS.photoBytesMax) return fail('validation', 400, { fields: ['photos'] });
    let buf: Buffer = Buffer.from(await f.arrayBuffer());
    const mime = sniffImage(buf);
    if (!mime) return fail('validation', 400, { fields: ['photos'] });
    if (mime === 'image/jpeg') buf = Buffer.from(stripJpegMetadata(buf));
    totalBytes += buf.length;
    prepared.push({ name: `photo-${i + 1}.${mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1]}`, type: mime, data: buf });
  }
  if (totalBytes > LIMITS.requestBytesMax) return fail('validation', 400, { fields: ['photos'] });

  // Tags and priority.
  const tags = ['web-form', `issue-${issue}`, customerStatus, group];
  let priority = PRIORITY[issue];
  if (issue === 'reaction' && fields.order_number && !verified) tags.push('order-unverified');
  if (issue === 'other' && /refund|cancel/i.test(fields.message)) {
    tags.push('refund-mention');
    priority = 'normal';
  }
  if (isRepeat) {
    tags.push('repeat-claim');
    priority = 'high';
  }

  const body = [
    `Issue: ${t(`issue.${issue}` as 'issue.other')}`,
    `Name: ${customerName}`,
    `Email: ${fields.email}`,
    fields.order_number ? `Order number entered: ${fields.order_number}${verified ? ' (verified)' : ' (not verified)'}` : '',
    fields.phone ? `Phone: ${fields.phone}` : '',
    '',
    'Message:',
    fields.message,
    verified
      ? [
          '',
          '--- Shopify ---',
          `Order: #${verified.on}`,
          `Placed: ${verified.created}`,
          `Fulfilment: ${verified.fulfilment}`,
          `Items: ${verified.items.join(', ')}`,
          `Tracking: ${[verified.carrier, verified.trackNo, verified.trackUrl].filter(Boolean).join(' ') || 'none yet'}`,
          `Country: ${verified.country ?? 'unknown'}`,
        ].join('\n')
      : '',
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');

  const subject = `[${t(`issue.${issue}` as 'issue.other')}] ${orderLabel || customerName}`;

  // Ticket. If Gorgias is down the customer still gets a success with a W- reference.
  let ticketId: string | null = null;
  let ref: string;
  let attachments: Attachment[] = [];
  try {
    attachments = await Promise.all(prepared.map(uploadAttachment));
    ticketId = await createTicket({ subject, customer: { email: fields.email, name: customerName }, tags, priority, body, attachments });
    ref = ticketId;
  } catch (err) {
    console.error('[support] gorgias failed', (err as Error).message);
    ref = `W-${submissionId.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
    await sendAlert('Support Urgent Alert', {
      reason: 'gorgias_down',
      ref,
      issue_type: issue,
      customer_email: fields.email,
      order_number: orderLabel || undefined,
      detail: 'Gorgias did not accept this request. Contact the customer by email. The message was not stored anywhere.',
    });
  }

  if (client) {
    const { error } = await client.from('support_requests').insert({
      submission_id: submissionId, issue_type: issue, ref, gorgias_ticket_id: ticketId,
      email_hash: emailHash, ip_hash: ipHash, order_hash: orderHash, ga_client_id: gaId,
      status: ticketId ? 'open' : 'gorgias_failed',
    });
    if (error) console.error('[support] log insert failed', error.message); // carry on
  }

  // Automatic reply (Klaviyo) and internal alerts. Failures here never fail the request.
  await sendKlaviyoEvent(
    'Support Request Submitted',
    { email: fields.email, first_name: fields.first_name, last_name: fields.last_name },
    {
      issue_type: issue,
      first_name: fields.first_name,
      ticket_ref: ref,
      ...(verified ? { order_number: `#${verified.on}` } : {}),
      ...(verified?.trackUrl ? { tracking_url: verified.trackUrl } : {}),
    },
    ref,
  );

  // PostHog: anonymous per-case events. The distinct id is the ticket ref, never an email.
  await captureServerEvent(`support:${ref}`, 'support_request_submitted', {
    issue_type: issue, country_group: group, customer_status: customerStatus,
    order_verified: Boolean(verified), gorgias_ok: Boolean(ticketId), photo_count: attachments.length,
  });

  if (issue === 'reaction') {
    await sendAlert('Support Urgent Alert', { reason: 'reaction', ref, issue_type: issue, ticket_url: ticketId ? ticketUrl(ticketId) : undefined });
  }

  if (isRepeat) {
    const history = countedClaims
      .map((c) => `${c.date.slice(0, 10)} ${c.issue_type} ${c.resolution} order ${c.order_number} ticket ${c.ticket_id} ${ticketUrl(c.ticket_id)}`);
    if (ticketId) {
      await addInternalNote(ticketId, `Repeat claim: ${countedClaims.length} past claim(s) in the last 12 months.\n${history.join('\n')}`)
        .catch((e) => console.error('[support] note failed', e.message));
    }
    await sendAlert('Support Repeat Claim Alert', {
      ref,
      claim_count: countedClaims.length,
      past_tickets: countedClaims.map((c) => ({ ticket_id: c.ticket_id, url: ticketUrl(c.ticket_id), date: c.date.slice(0, 10), resolution: c.resolution })),
    });
    await sendGa4Event('support_repeat_claim', { issue_type: issue, claim_count: countedClaims.length }, gaId);
    await captureServerEvent(`support:${ref}`, 'support_repeat_claim', { issue_type: issue, claim_count: countedClaims.length });
  }

  return Response.json({ ok: true, ref, customer_status: customerStatus, country_group: group, duplicate: false });
}

