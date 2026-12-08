import { fetchRetry } from './http';

function base(): string {
  const d = (process.env.GORGIAS_DOMAIN ?? '').replace(/^https?:\/\//, '').replace(/\.gorgias\.com.*$/, '');
  if (!d) throw new Error('Missing GORGIAS_DOMAIN');
  return `https://${d}.gorgias.com/api`;
}

function auth(): string {
  const email = process.env.GORGIAS_API_EMAIL;
  const key = process.env.GORGIAS_API_KEY;
  if (!email || !key) throw new Error('Missing Gorgias credentials');
  return 'Basic ' + Buffer.from(`${email}:${key}`).toString('base64');
}

export interface Attachment { url: string; name: string; size: number; content_type: string }

export async function uploadAttachment(file: { name: string; type: string; data: Buffer }): Promise<Attachment> {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(file.data)], { type: file.type }), file.name);
  const res = await fetchRetry(`${base()}/upload?type=attachment`, {
    method: 'POST',
    headers: { Authorization: auth() },
    body: form,
  }, 20000);
  if (!res.ok) throw new Error(`Gorgias upload ${res.status}`);
  const json = (await res.json()) as Attachment[];
  return json[0];
}

export interface NewTicket {
  subject: string;
  customer: { email: string; name: string };
  tags: string[];
  priority: 'critical' | 'high' | 'normal' | 'low';
  body: string;
  attachments: Attachment[];
}

/** First message is from the customer, to the support address, so replies land in the same ticket. */
export async function createTicket(t: NewTicket): Promise<string> {
  const to = process.env.GORGIAS_SUPPORT_ADDRESS;
  if (!to) throw new Error('Missing GORGIAS_SUPPORT_ADDRESS');
  const res = await fetchRetry(`${base()}/tickets`, {
    method: 'POST',
    headers: { Authorization: auth(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      channel: 'email',
      via: 'api',
      subject: t.subject,
      priority: t.priority,
      customer: { email: t.customer.email, name: t.customer.name },
      tags: t.tags.map((name) => ({ name })),
      messages: [
        {
          channel: 'email',
          via: 'api',
          from_agent: false,
          subject: t.subject,
          body_text: t.body,
          sender: { email: t.customer.email, name: t.customer.name },
          source: {
            type: 'email',
            from: { address: t.customer.email, name: t.customer.name },
            to: [{ address: to }],
          },
          attachments: t.attachments,
        },
      ],
    }),
  }, 20000);
  if (!res.ok) throw new Error(`Gorgias ticket ${res.status}`);
  const json = (await res.json()) as { id: number };
  return String(json.id);
}

export async function addCustomerMessage(ticketId: string, email: string, name: string, body: string): Promise<void> {
  const to = process.env.GORGIAS_SUPPORT_ADDRESS ?? '';
  const res = await fetchRetry(`${base()}/tickets/${encodeURIComponent(ticketId)}/messages`, {
    method: 'POST',
    headers: { Authorization: auth(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      channel: 'email',
      via: 'api',
      from_agent: false,
      body_text: body,
      sender: { email, name },
      source: { type: 'email', from: { address: email, name }, to: [{ address: to }] },
    }),
  });
  if (!res.ok) throw new Error(`Gorgias message ${res.status}`);
}

export async function addInternalNote(ticketId: string, body: string): Promise<void> {
  const res = await fetchRetry(`${base()}/tickets/${encodeURIComponent(ticketId)}/messages`, {
    method: 'POST',
    headers: { Authorization: auth(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ channel: 'internal-note', via: 'api', from_agent: true, body_text: body }),
  });
  if (!res.ok) throw new Error(`Gorgias note ${res.status}`);
}

export function ticketUrl(id: string): string {
  const d = (process.env.GORGIAS_DOMAIN ?? '').replace(/^https?:\/\//, '').replace(/\.gorgias\.com.*$/, '');
  return `https://${d}.gorgias.com/app/ticket/${id}`;
}
