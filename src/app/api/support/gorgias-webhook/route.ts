import { timingSafeEqual } from 'crypto';
import { db } from '@/lib/support/db';
import { sendGa4Event } from '@/lib/support/ga4-server';
import { captureServerEvent } from '@/lib/ritual/posthog';
import { RES_TAGS } from '@/lib/support/config';
import { findCustomerByEmail, parseClaims, saveClaims, type Claim } from '@/lib/support/shopify';

// Gorgias "ticket updated" HTTP integration. Accepts either the ticket object itself
// or { ticket: {...} } as the JSON body, with the shared secret in x-webhook-secret.
const CLAIM_RES = new Set(['res-reship', 'res-refund', 'res-discount']);

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** damaged: any of the three. delivery: reship or refund. any issue: a refund. */
function costsFlow(issue: string, res: string): boolean {
  if (res === 'res-refund') return true;
  if (issue === 'damaged') return CLAIM_RES.has(res);
  if (issue === 'delivery') return res === 'res-reship';
  return false;
}

interface GorgiasTicket {
  id?: number | string;
  status?: string;
  subject?: string;
  tags?: Array<{ name?: string } | string>;
  customer?: { email?: string };
  closed_datetime?: string | null;
}

export async function POST(req: Request) {
  const secret = process.env.GORGIAS_WEBHOOK_SECRET;
  // Header preferred; the URL form (?secret=...) is for HTTP integrations without a header field.
  const given = req.headers.get('x-webhook-secret') ?? new URL(req.url).searchParams.get('secret') ?? '';
  if (!secret || !safeEqual(given, secret)) return new Response('Unauthorized', { status: 401 });

  let ticket: GorgiasTicket;
  try {
    const body = await req.json();
    ticket = (body?.ticket ?? body) as GorgiasTicket;
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (!ticket?.id) return new Response('Bad request', { status: 400 });

  const ticketId = String(ticket.id);
  const client = db();
  if (!client) return Response.json({ ok: true, skipped: 'no_db' });

  const { data: row } = await client.from('support_requests')
    .select('id, issue_type, ga_client_id, created_at, status').eq('gorgias_ticket_id', ticketId)
    .order('created_at', { ascending: true }).limit(1).maybeSingle();
  if (!row) return Response.json({ ok: true, skipped: 'unknown_ticket' }); // not created by the form

  // A reopened ticket goes back to open, so duplicates add to it again.
  if (ticket.status !== 'closed') {
    if (row.status === 'closed') {
      await client.from('support_requests').update({ status: 'open', closed_at: null }).eq('gorgias_ticket_id', ticketId);
    }
    return Response.json({ ok: true, status: 'open' });
  }
  if (row.status === 'closed') return Response.json({ ok: true, skipped: 'already_closed' });

  const names = (ticket.tags ?? []).map((tg) => (typeof tg === 'string' ? tg : tg.name ?? ''));
  const res = names.find((n) => (RES_TAGS as readonly string[]).includes(n));
  if (!res) return Response.json({ ok: true, skipped: 'no_resolution_tag' }); // a Gorgias rule reopens it

  const closedAt = ticket.closed_datetime ? new Date(ticket.closed_datetime) : new Date();
  const days = Math.max(0, Math.round((closedAt.getTime() - new Date(row.created_at).getTime()) / 86_400_000));
  await client.from('support_requests').update({ status: 'closed', closed_at: closedAt.toISOString() }).eq('gorgias_ticket_id', ticketId);

  await sendGa4Event('support_case_closed', {
    issue_type: row.issue_type, resolution: res.replace(/^res-/, ''), days_to_close: days,
  }, row.ga_client_id);
  await captureServerEvent(`support:${ticketId}`, 'support_case_closed', {
    issue_type: row.issue_type, resolution: res.replace(/^res-/, ''), days_to_close: days,
  });

  // Claim history on the Shopify customer. Reactions are logged but never counted.
  const isReaction = row.issue_type === 'reaction';
  if (isReaction || costsFlow(row.issue_type, res)) {
    try {
      const email = ticket.customer?.email;
      const customer = email ? await findCustomerByEmail(email) : null;
      if (customer) {
        const order = ticket.subject?.match(/#(\d{3,8})/)?.[1] ?? '';
        const entry: Claim = {
          date: closedAt.toISOString(),
          issue_type: row.issue_type,
          resolution: res,
          ticket_id: ticketId,
          order_number: order ? `#${order}` : '',
          counted: !isReaction,
        };
        const existing = customer.claims.length ? customer.claims : parseClaims(null);
        await saveClaims(customer.customerId, [...existing.filter((c) => c.ticket_id !== ticketId), entry]);
      }
    } catch (err) {
      console.error('[support] claim write failed', (err as Error).message);
    }
  }

  return Response.json({ ok: true, status: 'closed', resolution: res });
}
