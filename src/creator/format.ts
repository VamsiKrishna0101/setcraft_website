import type { Channel, ContactMethod, Experience, PayoutMethodType, PlatformId, Terms } from './types';

export const money = (amount: number, currency: string) => {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount); }
  catch { return `${amount.toFixed(2)} ${currency}`; }
};
export const date = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
export const monthName = (ym: string) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const compact = (n: number) => new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n);

/** "12k", "1.2M", "8,500" → a number. Null when it is not a number. */
export function parseCount(text: string): number | null {
  const m = text.trim().toLowerCase().replace(/[,\s+]/g, '').match(/^(\d+(?:\.\d+)?)(k|m)?$/);
  return m ? Math.round(Number(m[1]) * (m[2] === 'm' ? 1e6 : m[2] === 'k' ? 1e3 : 1)) : null;
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export const platforms: Record<PlatformId, string> = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', x: 'X (Twitter)', reddit: 'Reddit', other: 'Other' };
export const contactMethods: Record<ContactMethod, string> = { email: 'Email', whatsapp: 'WhatsApp', sms: 'Text message', instagram: 'Instagram', tiktok: 'TikTok', telegram: 'Telegram' };
export const experiences: Record<Experience, string> = { new: 'Never promoted', under1: 'Less than a year', '1to3': '1 to 3 years', over3: 'More than 3 years' };
export const payoutMethods: Record<PayoutMethodType, { name: string; label: string; placeholder: string }> = {
  paypal: { name: 'PayPal', label: 'PayPal email', placeholder: 'you@example.com' },
  wise: { name: 'Wise', label: 'Wise email or @Wisetag', placeholder: '@yourtag' },
  upi: { name: 'UPI', label: 'UPI ID', placeholder: 'name@bank' },
};

const hosts: [RegExp, PlatformId][] = [
  [/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)linkedin\.com$/, 'linkedin'], [/(^|\.)(x|twitter)\.com$/, 'x'], [/(^|\.)reddit\.com$/, 'reddit'], [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'],
];
/** Turns a pasted profile link into a platform and handle. Null when it is not a web address. */
export function readProfileLink(text: string): Pick<Channel, 'platform' | 'handle' | 'url'> | null {
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`); } catch { return null; }
  if (!/\.[a-z]{2,}$/i.test(url.hostname)) return null;
  const platform = hosts.find(([re]) => re.test(url.hostname.toLowerCase()))?.[1] ?? 'other';
  const parts = url.pathname.split('/').filter(Boolean);
  const named = ['in', 'company', 'user', 'u', 'r', 'c', 'channel'].includes(parts[0] ?? '') ? parts[1] : parts[0];
  let handle = named ?? url.hostname;
  try { handle = decodeURIComponent(handle); } catch { /* keep the raw text */ }
  // Tracking parameters are dropped from the saved link.
  return { platform, handle: handle.replace(/^@/, ''), url: `https://${url.hostname}${url.pathname}` };
}

export function termsText(t: Terms): string {
  const rate = t.type === 'fixed' ? money(t.value, t.currency) : `${t.value}% of net revenue`;
  if (t.basis === 'first') return t.type === 'fixed' ? `${rate} for each new paying member` : `${rate} from each member’s first payment`;
  return `${rate} on every payment${t.maxPayments ? `, up to ${t.maxPayments} per member` : ''}`;
}

/** "Maya Torres" + 20 → MAYA20 */
export const suggestCode = (name: string, discount: number) =>
  `${(name.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().match(/[A-Z0-9]+/)?.[0] ?? 'CREATOR').slice(0, 12)}${discount || ''}`;
export const cleanCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);

export const trackedLink = (code: string, platform?: PlatformId) => `${window.location.origin}/c/${code}${platform ? `?from=${platform}` : ''}`;
