'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ISSUE_TYPES, LIMITS, ORDER_GATED, ORDER_OPTIONAL, isIssueType, showsOrderField, type IssueType,
} from '@/lib/support/config';
import { t } from '@/lib/support/support-form.i18n';
import { clarityEvent, claritySet, pushSupportEvent } from '@/lib/support/tracking';

type CheckState = 'idle' | 'checking' | 'ok' | 'not_found' | 'limited' | 'format';

const ORDER_RE = /^#?\d{4,6}$/; // mirrors ORDER_NUMBER_PATTERN; the server re-checks with its own config
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'hello@flowhealth.com';

const inputCls =
  'w-full px-3.5 py-2.5 text-sm rounded-xl focus-visible:rounded-xl border border-ink/[12.5%] bg-ink/[3.9%] text-ink placeholder:text-ink/25 focus:outline-none focus:border-ink/40 focus:bg-white transition-colors';
const labelCls = 'text-xs font-medium text-ink/55 tracking-[0.04em]';
const errCls = 'text-xs text-red-700 mt-1';

const empty = { first_name: '', last_name: '', email: '', order_number: '', phone: '', message: '' };

const isHeic = (f: File) => /image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);

/**
 * Resizes to a 2,000 px long edge in the browser and re-encodes as JPEG (which also drops
 * location data). iPhone HEIC photos are converted first, because most browsers can't open them.
 * Returns null if a HEIC file can't be converted, so the form shows the photo error.
 */
async function resizePhoto(file: File): Promise<File | null> {
  let source: Blob = file;
  if (isHeic(file)) {
    try {
      const { default: heic2any } = await import('heic2any');
      const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 });
      source = Array.isArray(out) ? out[0] : out;
    } catch {
      return null;
    }
  }
  try {
    const bmp = await createImageBitmap(source);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
    if (!blob) return isHeic(file) ? null : file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return isHeic(file) ? null : file;
  }
}

export default function SupportForm() {
  const [issue, setIssue] = useState<IssueType | null>(null);
  const [f, setF] = useState(empty);
  const [photos, setPhotos] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [check, setCheck] = useState<CheckState>('idle');
  const [token, setToken] = useState('');
  const [sending, setSending] = useState(false);
  const [busyPhotos, setBusyPhotos] = useState(false);
  const [topError, setTopError] = useState('');
  const [done, setDone] = useState<{ ref: string } | null>(null);

  const [submissionId, setSubmissionId] = useState('');
  const loadedAt = useRef(0);
  const lastChecked = useRef('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Made once the form loads; unique per attempt so a double-click never makes two tickets.
  useEffect(() => {
    setSubmissionId(crypto.randomUUID());
    loadedAt.current = Date.now();
    const q = new URLSearchParams(window.location.search).get('issue');
    if (isIssueType(q)) pick(q, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function reset() {
    // Topic changed: keep who they are and what they wrote, clear what only applied to the old topic.
    setF((p) => ({ ...empty, first_name: p.first_name, last_name: p.last_name, email: p.email, message: p.message }));
    setPhotos([]);
    setErrors({});
    setCheck('idle');
    setToken('');
    setTopError('');
    lastChecked.current = '';
  }

  function pick(next: IssueType, track = true) {
    reset();
    setIssue(next);
    if (track) {
      pushSupportEvent('support_issue_selected', { issue_type: next });
      claritySet('support_issue', next);
    }
  }

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setF((p) => ({ ...p, [k]: e.target.value }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: '' }));
    // Changing either half of the pair invalidates an earlier result.
    if (k === 'order_number' || k === 'email') {
      setToken('');
      setCheck((c) => (c === 'checking' ? c : 'idle'));
      lastChecked.current = '';
    }
  };

  async function runCheck(values = f) {
    if (!issue || !showsOrderField(issue)) return;
    const order = values.order_number.trim();
    const email = values.email.trim();
    if (!order || !email || !EMAIL_RE.test(email)) return;

    if (!ORDER_RE.test(order)) {
      setCheck('format');
      setErrors((p) => ({ ...p, order_number: t('error.order_format') }));
      pushSupportEvent('support_order_check', { issue_type: issue, check_result: 'format' });
      clarityEvent('support_check_failed');
      return;
    }
    const key = `${order}|${email.toLowerCase()}`;
    if (key === lastChecked.current) return;
    lastChecked.current = key;

    setCheck('checking');
    setToken('');
    setErrors((p) => ({ ...p, order_number: '' }));
    try {
      const res = await fetch('/api/support/check-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_number: order, email, issue_type: issue, first_name: values.first_name }),
      });
      const data = (await res.json()) as { status: 'ok' | 'not_found' | 'limited'; token?: string };
      setCheck(data.status);
      if (data.status === 'ok' && data.token) setToken(data.token);
      pushSupportEvent('support_order_check', { issue_type: issue, check_result: data.status });
      if (data.status !== 'ok') clarityEvent('support_check_failed');
    } catch {
      setCheck('not_found');
      lastChecked.current = '';
    }
  }

  async function onPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!picked.length) return;
    const all = [...photos.map((p) => p), ...picked];
    if (all.length > LIMITS.photosMax || picked.some((p) => p.size > LIMITS.photoBytesMax)) {
      setErrors((p) => ({ ...p, photos: t('error.photos') }));
      return;
    }
    setErrors((p) => ({ ...p, photos: '' }));
    setBusyPhotos(true);
    const resized = await Promise.all(picked.map(resizePhoto));
    setBusyPhotos(false);
    const ok = resized.filter((r): r is File => r !== null);
    if (ok.length < resized.length) setErrors((p) => ({ ...p, photos: t('error.photos') }));
    setPhotos((prev) => [...prev, ...ok].slice(0, LIMITS.photosMax));
  }

  const needsCheck = issue !== null && (ORDER_GATED.includes(issue) || (issue === 'other' && f.order_number.trim() !== ''));
  const sendLocked = !issue || sending || busyPhotos || (needsCheck && check !== 'ok');

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!f.first_name.trim()) e.first_name = t('error.required');
    if (!f.last_name.trim()) e.last_name = t('error.required');
    if (!f.email.trim()) e.email = t('error.required');
    else if (!EMAIL_RE.test(f.email.trim())) e.email = t('error.email');
    if (issue && ORDER_GATED.includes(issue) && !f.order_number.trim()) e.order_number = t('error.required');
    else if (f.order_number.trim() && !ORDER_RE.test(f.order_number.trim())) e.order_number = t('error.order_format');
    if (issue === 'damaged' && photos.length < 1) e.photos = t('error.photos');
    const len = f.message.trim().length;
    if (len === 0) e.message = t('error.required');
    else if (len < LIMITS.messageMin || len > LIMITS.messageMax) e.message = t('error.message_length');
    return e;
  }

  async function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (!issue || sendLocked) return;
    const e = validate();
    setErrors(e);
    setTopError('');
    if (Object.keys(e).length) return;

    setSending(true);
    const data = new FormData(ev.currentTarget);
    data.set('issue_type', issue);
    data.set('submission_id', submissionId);
    data.set('loaded_at', String(loadedAt.current));
    data.set('token', token);
    photos.forEach((p) => data.append('photos', p));
    try {
      const res = await fetch('/api/support', { method: 'POST', body: data });
      const json = await res.json();
      if (json.ok) {
        pushSupportEvent('support_submitted', {
          issue_type: issue,
          customer_status: json.customer_status ?? 'not-customer',
          country_group: json.country_group ?? 'other',
          duplicate: !!json.duplicate,
        });
        clarityEvent('support_submitted');
        setDone({ ref: String(json.ref) });
        requestAnimationFrame(() => headingRef.current?.focus());
        return;
      }
      if (json.block_reason) pushSupportEvent('support_blocked', { issue_type: issue, block_reason: json.block_reason });
      switch (json.error) {
        case 'no_account': setErrors({ email: t('error.no_account') }); break;
        case 'email_disposable': setErrors({ email: t('error.email_disposable') }); break;
        case 'email': setErrors({ email: t('error.email') }); break;
        case 'rate_limited': setTopError(t('error.rate_limited')); break;
        case 'check_required': setTopError(t('error.check_required')); setCheck('idle'); lastChecked.current = ''; break;
        default: setTopError(t('error.generic', { support_email: SUPPORT_EMAIL }));
      }
    } catch {
      setTopError(t('error.generic', { support_email: SUPPORT_EMAIL }));
    } finally {
      setSending(false);
    }
  }

  const showPanel = issue === 'subscription';
  const showForm = true; // the fields are always open; Send unlocks once a topic is chosen
  const orderLabel = issue && ORDER_OPTIONAL.includes(issue) ? t('field.order_number_optional') : t('field.order_number');
  const checkMsg = useMemo(() => {
    if (check === 'ok') return t('check.ok');
    if (check === 'not_found') return t('check.not_found');
    if (check === 'limited') return t('check.limited');
    return '';
  }, [check]);

  if (done) {
    return (
      <div role="status" aria-live="polite" className="flex flex-col items-center text-center py-10 gap-4">
        <div className="w-12 h-12 rounded-full bg-ink/[3.9%] flex items-center justify-center">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M5 13l4 4L19 7" stroke="var(--color-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <p ref={headingRef} tabIndex={-1} className="text-sm text-ink leading-relaxed max-w-xs outline-none">
          {t('success', { first_name: f.first_name, email: f.email, ref: done.ref })}
        </p>
      </div>
    );
  }

  return (
    <div data-clarity-mask="true">
      <h2 ref={headingRef} tabIndex={-1} className="flow-h4 mb-1 outline-none">{t('title')}</h2>
      <p className="text-sm text-[rgba(30,24,84,0.65)] mb-5">{t('intro')}</p>

      <div className="mb-5 space-y-1.5">
        <label htmlFor="sf-topic" className={labelCls}>{t('field.topic')}</label>
        <select
          id="sf-topic" value={issue ?? ''}
          onChange={(e) => e.target.value && pick(e.target.value as IssueType)}
          className={`${inputCls} appearance-none bg-no-repeat pr-10`}
          style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' fill='none'%3E%3Cpath d='M1 1.5l5 5 5-5' stroke='%231E1854' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")", backgroundPosition: 'right 14px center' }}
        >
          <option value="" disabled>{t('topic.placeholder')}</option>
          {ISSUE_TYPES.map((it) => (
            <option key={it} value={it}>{t(`issue.${it}` as 'issue.other')}</option>
          ))}
        </select>
      </div>

      {showPanel && (
        <div className="rounded-xl border border-ink/[12.5%] bg-ink/[3.9%] p-5 space-y-4">
          <p className="text-sm text-ink/75 leading-relaxed">{t('sub.panel')}</p>
          <a
            href="/pages/subscription"
            onClick={() => pushSupportEvent('support_self_serve_click', { issue_type: 'subscription' })}
            className="btn-cta block w-full py-3.5 rounded-xl text-white text-center text-xs tracking-[0.08em] uppercase font-semibold"
          >
            {t('sub.button')}
          </a>
          <p className="text-xs text-ink/55 leading-relaxed">{t('sub.cancel_rule')}</p>
        </div>
      )}

      {showForm && (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {/* Honeypot: people never see or fill this. */}
          <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden' }}>
            <label>Company<input type="text" name="company" tabIndex={-1} autoComplete="off" /></label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="sf-first" className={labelCls}>{t('field.first_name')}</label>
              <input id="sf-first" name="first_name" maxLength={LIMITS.nameMax} autoComplete="given-name" value={f.first_name} onChange={set('first_name')} aria-invalid={!!errors.first_name} className={inputCls} />
              {errors.first_name && <p className={errCls}>{errors.first_name}</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="sf-last" className={labelCls}>{t('field.last_name')}</label>
              <input id="sf-last" name="last_name" maxLength={LIMITS.nameMax} autoComplete="family-name" value={f.last_name} onChange={set('last_name')} aria-invalid={!!errors.last_name} className={inputCls} />
              {errors.last_name && <p className={errCls}>{errors.last_name}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sf-email" className={labelCls}>{t('field.email')}</label>
            <input id="sf-email" name="email" type="email" autoComplete="email" value={f.email} onChange={set('email')} onBlur={() => runCheck()} aria-invalid={!!errors.email} className={inputCls} />
            {errors.email && <p className={errCls} role="alert">{errors.email}</p>}
          </div>

          {issue && showsOrderField(issue) && (
            <div className="space-y-1.5">
              <label htmlFor="sf-order" className={labelCls}>{orderLabel}</label>
              <div className="relative">
                <input
                  id="sf-order" name="order_number" inputMode="numeric" placeholder="#1042" autoComplete="off"
                  value={f.order_number} onChange={set('order_number')} onBlur={() => runCheck()}
                  aria-describedby="sf-order-help sf-order-check" aria-invalid={!!errors.order_number || check === 'not_found'}
                  className={`${inputCls} ${check === 'ok' ? 'pr-10' : ''}`}
                />
                {check === 'ok' && (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 text-green-700">
                    <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
              <p id="sf-order-help" className="text-xs text-ink/45">{t('help.order_number')}</p>
              <div id="sf-order-check" aria-live="polite" className="min-h-0">
                {check === 'checking' && <p className="text-xs text-ink/55">...</p>}
                {checkMsg && <p className={check === 'ok' ? 'text-xs text-green-800' : errCls}>{checkMsg}</p>}
                {errors.order_number && check !== 'not_found' && <p className={errCls}>{errors.order_number}</p>}
              </div>
            </div>
          )}

          {issue === 'damaged' && (
            <div className="space-y-1.5">
              <label htmlFor="sf-photos" className={labelCls}>{t('field.photos')}</label>
              <input id="sf-photos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple onChange={onPhotos} className="block w-full text-sm text-ink/75 file:mr-3 file:rounded-lg file:border file:border-ink/20 file:bg-white file:px-3 file:py-1.5 file:text-xs" />
              <p className="text-xs text-ink/45">{t('help.photos')}</p>
              {photos.length > 0 && (
                <ul className="text-xs text-ink/65 space-y-1">
                  {photos.map((p, i) => (
                    <li key={i} className="flex items-center justify-between gap-3">
                      <span className="truncate">{p.name}</span>
                      <button type="button" className="underline shrink-0" onClick={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}>Remove</button>
                    </li>
                  ))}
                </ul>
              )}
              {errors.photos && <p className={errCls} role="alert">{errors.photos}</p>}
            </div>
          )}

          {issue === 'reaction' && (
            <div className="space-y-1.5">
              <label htmlFor="sf-phone" className={labelCls}>{t('field.phone')}</label>
              <input id="sf-phone" name="phone" type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} className={inputCls} />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="sf-message" className={labelCls}>{t('field.message')}</label>
            <textarea id="sf-message" name="message" rows={4} maxLength={LIMITS.messageMax} value={f.message} onChange={set('message')} aria-invalid={!!errors.message} className={`${inputCls} resize-none`} />
            <div className="flex justify-between">
              <span className={errCls}>{errors.message}</span>
              <span className="text-xs text-ink/35">{f.message.length}/{LIMITS.messageMax}</span>
            </div>
          </div>

          <div aria-live="assertive">
            {topError && (
              <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">{topError}</div>
            )}
          </div>

          <button
            type="submit" disabled={sendLocked} aria-busy={sending}
            className="btn-cta w-full py-3.5 rounded-xl text-white text-xs tracking-[0.08em] uppercase font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {sending && <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />}
            {sending ? t('button.sending') : t('button.submit')}
          </button>

          <p className="text-center text-xs text-[rgba(30,24,84,0.4)] leading-relaxed">
            By contacting us, you agree to our{' '}
            <a href="/pages/terms-and-conditions" className="underline hover:text-ink transition-colors">Terms of Service</a>
            {' '}and{' '}
            <a href="/pages/privacy-policy" className="underline hover:text-ink transition-colors">Privacy Policy</a>.
          </p>
        </form>
      )}
    </div>
  );
}
