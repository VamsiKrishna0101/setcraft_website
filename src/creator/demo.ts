/**
 * Sample backend for `npm run dev:demo`. It keeps its data in this browser tab, so every
 * screen can be clicked through without a server. All people and numbers here are invented.
 * Production builds never include this file.
 */
import { ApiError, type Session } from './api';
import { cleanCode } from './format';
import type {
  AdminCreator, Application, ApplicationInput, Channel, Dashboard, Experience, Invite, PayoutMethod, Profile, Terms, Withdrawal, WithdrawalRequest,
} from './types';

export const DEMO_ADMIN = 'admin@demo.test';
export const DEMO_CREATOR = 'maya@demo.test';
export const DEMO_INVITE = 'demo-invite';

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const month = (back: number) => { const d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth() - back, 1)).toISOString().slice(0, 7); };
const uid = () => Math.random().toString(36).slice(2, 10);

const expPoints: Record<Experience, number> = { new: 0, under1: 5, '1to3': 10, over3: 15 };
/** Same formula as CREATOR-BACKEND.md. */
function score(followers: number, views: number, experience: Experience) {
  const log = (n: number, top: number) => Math.min(1, Math.log10(Math.max(1, n)) / Math.log10(top));
  const engagement = followers ? Math.min(1, views / followers / 0.3) : 0;
  return Math.round(35 * log(followers, 1e6) + 35 * log(views, 3e5) + 15 * engagement + expPoints[experience]);
}
const ch = (platform: Channel['platform'], handle: string, followers: number, avgViews: number): Channel =>
  ({ platform, handle, followers, avgViews, url: `https://${platform}.com/${handle}` });

function application(input: Omit<ApplicationInput, 'acceptedRules'>, extra: Partial<Application> = {}): Application {
  const followers = input.channels.reduce((s, c) => s + c.followers, 0);
  const avgViews = Math.max(0, ...input.channels.map(c => c.avgViews));
  return { id: uid(), status: 'new', emailVerified: true, createdAt: new Date().toISOString(), adminNote: '', followers, avgViews, score: score(followers, avgViews, input.experience), ...input, ...extra };
}

interface Db { applications: Application[]; creators: AdminCreator[]; payoutMethods: Record<string, PayoutMethod | null>; requests: WithdrawalRequest[]; history: Withdrawal[]; profile: Profile; dashboard: Dashboard; invites: Record<string, string> }

function seed(): Db {
  const fixed: Terms = { type: 'fixed', value: 5, currency: 'USD', basis: 'first', maxPayments: null };
  const percent: Terms = { type: 'percent', value: 25, currency: 'USD', basis: 'every', maxPayments: 12 };
  const applications = [
    application({ name: 'Lena Fischer', email: 'lena@demo.test', country: 'DE', contactMethod: 'instagram', contactValue: '@lena.lifts', channels: [ch('instagram', 'lena.lifts', 48200, 21000), ch('tiktok', 'lenalifts', 91500, 64000)], experience: '1to3', earningsPreference: 'custom', earningsNote: '$7 for each member. I can post 3 videos a month.', questions: 'Can I get a few months of SetCraft free so I can show my real workouts?' }, { createdAt: ago(1) }),
    application({ name: 'Tom Hughes', email: 'tom@demo.test', country: 'GB', contactMethod: 'whatsapp', contactValue: '+447700900123', channels: [ch('youtube', 'tomtrainsathome', 12700, 5400)], experience: 'under1', earningsPreference: 'standard', earningsNote: '', questions: '' }, { createdAt: ago(3) }),
    application({ name: 'Sofia Marin', email: 'sofia@demo.test', country: 'ES', contactMethod: 'email', contactValue: 'sofia@demo.test', channels: [ch('tiktok', 'sofiamueve', 310000, 88000)], experience: 'over3', earningsPreference: 'custom', earningsNote: '25% on renewals as well, not only the first payment.', questions: 'Do I need to send videos for approval before I post?' }, { createdAt: ago(6) }),
    application({ name: 'Jay Carter', email: 'jay@demo.test', country: 'US', contactMethod: 'sms', contactValue: '+12025550143', channels: [ch('reddit', 'jay_liftlog', 2100, 900)], experience: 'new', earningsPreference: 'standard', earningsNote: '', questions: 'How long does Android take?' }, { createdAt: ago(12), emailVerified: false }),
    application({ name: 'Maya Torres', email: DEMO_CREATOR, country: 'US', contactMethod: 'email', contactValue: DEMO_CREATOR, channels: [ch('tiktok', 'mayamoves', 76000, 31000)], experience: '1to3', earningsPreference: 'standard', earningsNote: '', questions: '' }, { createdAt: ago(96), status: 'accepted' }),
  ];
  const creators: AdminCreator[] = [
    { id: 'c-maya', name: 'Maya Torres', email: DEMO_CREATOR, isActive: true, hasSetPassword: true, joinedAt: ago(92), contactMethod: 'email', contactValue: DEMO_CREATOR, code: 'MAYA20', discountPercent: 20, terms: fixed, signups: 41, paying: 18, refunded: 2, clicks: 1264, balances: [{ currency: 'USD', pending: 30, payable: 25, paid: 35 }] },
    { id: 'c-noah', name: 'Noah Berg', email: 'noah@demo.test', isActive: true, hasSetPassword: true, joinedAt: ago(60), contactMethod: 'whatsapp', contactValue: '+46701740605', code: 'NOAH15', discountPercent: 15, terms: percent, signups: 22, paying: 9, refunded: 0, clicks: 540, balances: [{ currency: 'EUR', pending: 18.4, payable: 0, paid: 0 }] },
  ];
  const signup = (d: number, status: Dashboard['signups'][number]['status'], plan: string | null, earningStatus: Dashboard['signups'][number]['earningStatus'], paid: number | null): Dashboard['signups'][number] => ({
    code: 'MAYA20', signedUpAt: ago(d), status, plan, payments: paid === null ? 0 : 1, lastPaymentAt: paid === null ? null : ago(paid),
    earned: earningStatus && earningStatus !== 'reversed' ? 5 : 0, currency: paid === null ? null : 'USD', earningStatus, readyAt: earningStatus === 'pending' && paid !== null ? ago(paid - 30) : null,
  });
  const dashboard: Dashboard = {
    creator: { name: 'Maya Torres', email: DEMO_CREATOR, revenueSharePct: 0, terms: fixed }, holdDays: 30,
    codes: [{ code: 'MAYA20', discountPercent: 20, isActive: true, signups: 41, paying: 18 }],
    counts: { signups: 41, paying: 18, codeEnteredOnly: 21, notPaidYet: 21, refunded: 2 },
    daily: Array.from({ length: 90 }, (_, i) => {
      const signups = Math.max(0, Math.round(1.5 + Math.sin(i / 6) * 1.5 + (i > 75 ? 2 : 0) - (i % 7 === 3 ? 2 : 0)));
      return { date: ago(89 - i).slice(0, 10), signups, paying: Math.floor(signups / 2) };
    }),
    totals: { USD: { gross: 719.82, tax: 61.4, storeFee: 98.8, net: 559.62, earned: 90, pending: 30, payable: 25, paid: 35 } },
    monthly: [{ month: month(0), currency: 'USD', payments: 6, gross: 239.94, net: 186.5, earned: 30 }, { month: month(1), currency: 'USD', payments: 5, gross: 199.95, net: 155.4, earned: 25 }, { month: month(2), currency: 'USD', payments: 7, gross: 279.93, net: 217.7, earned: 35 }],
    signups: [signup(1, 'Code entered', null, null, null), signup(4, 'Trial', 'Annual', null, null), signup(17, 'Paying', 'Annual', 'pending', 3), signup(23, 'Paying', 'Monthly', 'pending', 9), signup(31, 'Refunded', 'Annual', 'reversed', 17), signup(49, 'Paying', 'Annual', 'ready', 35), signup(88, 'Cancelled', 'Monthly', 'paid', 74)],
    clicks: [{ platform: 'tiktok', clicks: 812 }, { platform: 'instagram', clicks: 337 }, { platform: 'whatsapp', clicks: 74 }, { platform: 'reddit', clicks: 41 }],
    withdrawals: [{ id: 'p1', amount: 35, currency: 'USD', status: 'paid', requestedAt: ago(13), paidAt: ago(12), reference: 'PayPal DEMO-001' }],
  };
  return {
    applications, creators, dashboard, invites: { [DEMO_INVITE]: 'c-maya' },
    payoutMethods: { 'c-maya': { type: 'paypal', account: 'maya@demo.test' }, 'c-noah': { type: 'wise', account: '@noahberg' } },
    requests: [{ id: 'w-noah', name: 'Noah Berg', email: 'noah@demo.test', currency: 'EUR', amount: 41.75, subscriptions: 4, requestedAt: ago(1), payoutMethod: { type: 'wise', account: '@noahberg' } }],
    history: [{ id: 'p1', creatorName: 'Maya Torres', amount: 35, currency: 'USD', status: 'paid', requestedAt: ago(13), paidAt: ago(12), reference: 'PayPal DEMO-001' }],
    profile: { name: 'Maya Torres', email: DEMO_CREATOR, country: 'US', contactMethod: 'email', contactValue: DEMO_CREATOR, payoutMethod: { type: 'paypal', account: 'maya@demo.test' } },
  };
}

const KEY = 'setcraft.creator.demo';
const load = (): Db => { try { const s = sessionStorage.getItem(KEY); if (s) return JSON.parse(s) as Db; } catch { /* start fresh */ } return seed(); };
const inviteFor = (db: Db, c: AdminCreator): Invite => {
  const token = uid(); db.invites[token] = c.id;
  return { creatorId: c.id, name: c.name, email: c.email, code: c.code, contactMethod: c.contactMethod, contactValue: c.contactValue, inviteUrl: `${location.origin}/creator/set-password#token=${token}`, expiresAt: new Date(Date.now() + 7 * DAY).toISOString() };
};

export async function handle(method: string, path: string, body: unknown, session: Session | null): Promise<unknown> {
  await new Promise(r => setTimeout(r, 220));
  const db = load();
  const result = route(db, method, new URL(path, location.origin), (body ?? {}) as never, session);
  try { sessionStorage.setItem(KEY, JSON.stringify(db)); } catch { /* not saved */ }
  return structuredClone(result);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function route(db: Db, method: string, url: URL, b: any, session: Session | null): unknown {
  const p = url.pathname, q = url.searchParams, key = `${method} ${p}`;
  const fail = (message: string, status = 400): never => { throw new ApiError(message, status); };
  const need = (role: Session['role']) => { if (session?.role !== role) fail('Sign in again.', 401); };

  if (key === 'POST /api/creator/applications') {
    const { acceptedRules: _, ...input } = b as ApplicationInput;
    if (db.applications.some(a => a.email === input.email && a.status === 'new')) fail('This email already has an application waiting for review.', 409);
    const a = application(input, { emailVerified: false }); db.applications.unshift(a);
    return { data: { id: a.id, email: a.email } };
  }
  if (key === 'POST /api/creator/applications/resend' || key === 'POST /api/creator/password/forgot' || key === 'POST /api/creator/clicks') return {};
  if (key === 'POST /api/creator/applications/verify') {
    const a = db.applications.find(x => !x.emailVerified) ?? fail('This link has expired. Apply again to get a new one.', 410);
    a.emailVerified = true; return { data: { name: a.name } };
  }
  if (method === 'GET' && p.startsWith('/api/creator/codes/')) {
    const c = db.creators.find(x => x.code === decodeURIComponent(p.split('/').pop()!).toUpperCase()) ?? fail('This code does not exist.', 404);
    return { data: { code: c.code, creatorName: c.name, discountPercent: c.discountPercent, isActive: c.isActive } };
  }
  if (key === 'POST /api/creator/login') {
    const role = b.email === DEMO_ADMIN ? 'admin' : b.email === DEMO_CREATOR ? 'creator' : null;
    return role ? { token: 'demo', role } : fail('That email and password do not match.', 401);
  }
  if (key === 'POST /api/creator/login/google') return { token: 'demo', role: 'creator' };
  if (key === 'POST /api/creator/login/code') return { sent: true };
  if (key === 'POST /api/creator/login/code/verify') return b.code === '000000' ? fail('That code is wrong or has expired. Request a new one.', 401) : { token: 'demo', role: 'creator' };
  if (key === 'POST /api/creator/password/set') {
    const c = db.creators.find(x => x.id === db.invites[b.token]) ?? fail('This link has expired or was already used. Ask SetCraft for a new one.', 410);
    c.hasSetPassword = true; delete db.invites[b.token]; return { token: 'demo', role: 'creator' };
  }

  if (p.startsWith('/api/creator/me')) {
    need('creator');
    if (key === 'GET /api/creator/me/dashboard') return { data: db.dashboard };
    if (key === 'GET /api/creator/me/profile') return { data: db.profile };
    if (key === 'PATCH /api/creator/me/profile') { Object.assign(db.profile, b); db.dashboard.creator.name = db.profile.name; return { data: db.profile }; }
    if (key === 'POST /api/creator/me/password') return b.currentPassword === 'wrong' ? fail('Your current password is not right.', 403) : { token: 'demo', role: 'creator' };
    if (key === 'POST /api/creator/me/withdrawals') {
      const t = db.dashboard.totals[b.currency], method = db.profile.payoutMethod;
      if (!method) return fail('Add your payout details first.', 422);
      if (!t || t.payable <= 0 || t.payable !== b.amount) return fail('Your balance has changed. Refresh and try again.', 409);
      const w: Withdrawal = { id: uid(), creatorName: db.profile.name, amount: b.amount, currency: b.currency, status: 'requested', requestedAt: new Date().toISOString(), paidAt: null, reference: '' };
      t.requested = (t.requested ?? 0) + t.payable; t.payable = 0; db.dashboard.withdrawals!.unshift(w);
      db.dashboard.signups.forEach(s => { if (s.earningStatus === 'ready') s.earningStatus = 'requested'; });
      db.requests.push({ id: w.id, name: db.profile.name, email: db.profile.email, currency: b.currency, amount: b.amount, subscriptions: Math.round(b.amount / 5), requestedAt: w.requestedAt, payoutMethod: method });
      const bal = db.creators.find(c => c.id === 'c-maya')!.balances.find(x => x.currency === b.currency); if (bal) bal.payable = 0;
      return {};
    }
    if (key === 'PUT /api/creator/me/payout-method') {
      if (b.currentPassword === 'wrong') fail('Your current password is not right.', 403);
      db.profile.payoutMethod = db.payoutMethods['c-maya'] = { type: b.type, account: b.account }; return { data: db.profile };
    }
  }

  if (p.startsWith('/api/admin')) {
    need('admin');
    const [, , , group, itemId, action] = p.split('/');
    if (group === 'creator-applications' && !itemId) {
      const is = (k: string, v: string) => q.get(k) === 'all' || q.get(k) === v;
      const search = (q.get('search') ?? '').toLowerCase(), since = Number(q.get('days')) ? Date.now() - Number(q.get('days')) * DAY : 0;
      const items = db.applications.filter(a => is('status', a.status) && is('experience', a.experience)
        && (q.get('platform') === 'all' || a.channels.some(c => c.platform === q.get('platform')))
        && a.followers >= Number(q.get('minFollowers')) && a.avgViews >= Number(q.get('minViews')) && Date.parse(a.createdAt) >= since
        && `${a.name} ${a.email} ${a.channels.map(c => c.handle).join(' ')}`.toLowerCase().includes(search));
      const by: Record<string, (x: Application, y: Application) => number> = {
        score: (x, y) => y.score - x.score, newest: (x, y) => y.createdAt.localeCompare(x.createdAt), oldest: (x, y) => x.createdAt.localeCompare(y.createdAt),
        followers: (x, y) => y.followers - x.followers, views: (x, y) => y.avgViews - x.avgViews,
      };
      const page = Number(q.get('page')) || 1, pageSize = 20;
      return { data: { items: items.sort(by[q.get('sort') ?? 'score']).slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize, newCount: db.applications.filter(a => a.status === 'new').length, withdrawalCount: db.requests.length } };
    }
    if (group === 'creator-applications') {
      const a = db.applications.find(x => x.id === itemId) ?? fail('Application not found.', 404);
      if (method === 'PATCH') { a.adminNote = b.adminNote; return {}; }
      if (action === 'reject') { a.status = 'rejected'; return {}; }
      const code = cleanCode(b.code);
      if (db.creators.some(c => c.code === code)) fail(`${code} is already taken. Try another code.`, 409);
      a.status = 'accepted';
      const c: AdminCreator = { id: `c-${a.id}`, name: a.name, email: a.email, isActive: true, hasSetPassword: false, joinedAt: new Date().toISOString(), contactMethod: a.contactMethod, contactValue: a.contactValue, code, discountPercent: b.discountPercent, terms: b.terms, signups: 0, paying: 0, refunded: 0, clicks: 0, balances: [] };
      db.creators.unshift(c); db.payoutMethods[c.id] = null;
      return { data: inviteFor(db, c) };
    }
    if (key === 'GET /api/admin/creators') return { data: db.creators };
    if (group === 'creators') {
      const c = db.creators.find(x => x.id === itemId) ?? fail('Creator not found.', 404);
      if (action === 'invite') return { data: inviteFor(db, c) };
      Object.assign(c, b);
      if (c.id === 'c-maya') { db.dashboard.creator.terms = c.terms; db.dashboard.codes[0].isActive = c.isActive; }
      return { data: c };
    }
    if (key === 'GET /api/admin/creator-withdrawals') return { data: { requests: db.requests, history: db.history } };
    if (group === 'creator-withdrawals' && action === 'paid') {
      const r = db.requests.find(x => x.id === itemId) ?? fail('This withdrawal is already recorded as paid.', 409);
      db.requests = db.requests.filter(x => x !== r);
      const paid = { status: 'paid' as const, paidAt: new Date().toISOString(), reference: b.reference };
      db.history.unshift({ id: r.id, creatorName: r.name, amount: r.amount, currency: r.currency, requestedAt: r.requestedAt, ...paid });
      const bal = db.creators.find(c => c.email === r.email)?.balances.find(x => x.currency === r.currency); if (bal) bal.paid += r.amount;
      const mine = db.dashboard.withdrawals!.find(w => w.id === r.id);
      if (mine) { Object.assign(mine, paid); const t = db.dashboard.totals[r.currency]; t.requested = (t.requested ?? 0) - r.amount; t.paid += r.amount; db.dashboard.signups.forEach(s => { if (s.earningStatus === 'requested') s.earningStatus = 'paid'; }); }
      return {};
    }
  }
  return fail(`The demo has no ${key}.`, 404);
}
