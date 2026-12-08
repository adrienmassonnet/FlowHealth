import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'crypto';

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name}`);
  return v;
}

/** Salted SHA-256, so logs never hold a raw email, IP or order number. */
export function hashValue(value: string): string {
  return createHmac('sha256', need('HASH_SALT')).update(value.trim().toLowerCase()).digest('hex');
}

function tokenKey(): Buffer {
  return createHash('sha256').update(need('SUPPORT_TOKEN_SECRET')).digest();
}

/** Encrypted + authenticated (AES-256-GCM): the browser holds it but cannot read or forge it. */
export function sealToken(payload: object): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', tokenKey(), iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString('base64url');
}

export function openToken<T>(token: string): T | null {
  try {
    const raw = Buffer.from(token, 'base64url');
    if (raw.length < 29) return null;
    const decipher = createDecipheriv('aes-256-gcm', tokenKey(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const dec = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
    return JSON.parse(dec.toString('utf8')) as T;
  } catch {
    return null;
  }
}
