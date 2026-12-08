import { resolveMx } from 'dns/promises';
import { LIMITS } from './config';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Compact list of common throwaway providers. The brief names the
// `disposable-email-domains` package; swap this set for it if the dependency is added.
const DISPOSABLE = new Set([
  'mailinator.com','guerrillamail.com','guerrillamail.net','guerrillamail.org','guerrillamailblock.com','sharklasers.com',
  'grr.la','10minutemail.com','10minutemail.net','tempmail.com','temp-mail.org','temp-mail.io','tempmail.net','tempail.com',
  'throwawaymail.com','yopmail.com','yopmail.fr','yopmail.net','trashmail.com','trashmail.net','trashmail.de','getnada.com',
  'nada.email','maildrop.cc','mailnesia.com','dispostable.com','fakeinbox.com','mintemail.com','mohmal.com','emailondeck.com',
  'spamgourmet.com','mytemp.email','moakt.com','tmpmail.org','tmpmail.net','burnermail.io','inboxkitten.com','mailcatch.com',
  'discard.email','discardmail.com','spambox.us','spam4.me','mailforspam.com','tempinbox.com','tempr.email','dropmail.me',
  'fakemail.net','fakemailgenerator.com','emailfake.com','email-fake.com','generator.email','harakirimail.com','jetable.org',
  'meltmail.com','mailtemp.net','temporary-mail.net','tempmailo.com','tempmailaddress.com','minuteinbox.com','luxusmail.org',
  'cs.email','byom.de','wegwerfmail.de','wegwerfmail.net','einrot.com','sofort-mail.de','trash-mail.com','owlymail.com',
  'inboxbear.com','1secmail.com','1secmail.net','1secmail.org','vomoto.com','linshiyouxiang.net','mail.tm','tempm.com',
]);

export function validEmailSyntax(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email);
}

export function isDisposable(email: string): boolean {
  const domain = email.split('@')[1]?.toLowerCase() ?? '';
  return DISPOSABLE.has(domain);
}

/** True when the domain can receive mail. A timeout lets the request through. */
export async function hasMx(email: string): Promise<boolean> {
  const domain = email.split('@')[1];
  if (!domain) return false;
  try {
    const records = await Promise.race([
      resolveMx(domain),
      new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), 2000)),
    ]);
    if (records === 'timeout') return true;
    return records.length > 0;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    // Definitive "no such domain / no mail records" is a no. Any other DNS hiccup lets it through.
    return !(code === 'ENOTFOUND' || code === 'ENODATA');
  }
}

export type Mime = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic';

/** Checks the real file signature, not the declared type or extension. */
export function sniffImage(b: Buffer): Mime | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (b.toString('ascii', 4, 8) === 'ftyp') {
    const brand = b.toString('ascii', 8, 12);
    if (['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'].includes(brand)) return 'image/heic';
  }
  return null;
}

/** Drops EXIF / XMP / IPTC (APP1, APP13) from a JPEG so GPS and device data never reach the ticket. */
export function stripJpegMetadata(b: Buffer): Buffer {
  if (!(b[0] === 0xff && b[1] === 0xd8)) return b;
  const out: Buffer[] = [b.subarray(0, 2)];
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) { out.push(b.subarray(i)); break; }
    const marker = b[i + 1];
    if (marker === 0xda || marker === 0xd9) { out.push(b.subarray(i)); break; } // start of scan: rest is pixel data
    const len = b.readUInt16BE(i + 2);
    const segment = b.subarray(i, i + 2 + len);
    if (marker !== 0xe1 && marker !== 0xed) out.push(segment);
    i += 2 + len;
  }
  return Buffer.concat(out);
}

export interface ParsedFields {
  issue_type: string;
  first_name: string;
  last_name: string;
  email: string;
  order_number: string;
  phone: string;
  message: string;
}

export function validateFields(f: ParsedFields): string[] {
  const errs: string[] = [];
  if (!f.first_name || f.first_name.length > LIMITS.nameMax) errs.push('first_name');
  if (!f.last_name || f.last_name.length > LIMITS.nameMax) errs.push('last_name');
  if (!validEmailSyntax(f.email)) errs.push('email');
  if (f.message.length < LIMITS.messageMin || f.message.length > LIMITS.messageMax) errs.push('message');
  if (f.phone && !/^[+\d][\d\s().-]{5,24}$/.test(f.phone)) errs.push('phone');
  return errs;
}
