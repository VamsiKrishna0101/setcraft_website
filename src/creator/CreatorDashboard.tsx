import { useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { changePassword, fetchDashboard, fetchProfile, requestWithdrawal, savePayoutMethod, session, updateProfile } from './api';
import { passwordError } from './Auth';
import { countries } from './countries';
import { compact, contactMethods, date, money, monthName, payoutMethods, platforms, termsText, trackedLink } from './format';
import type { ContactMethod, Dashboard, EarningStatus, PayoutMethodType, PlatformId, Profile, Terms, Totals } from './types';
import { Choice, CopyButton, Dialog, ErrorNote, Field, message, Pill, Shell, signOut, Tabs, useLoad, useTab } from './ui';

const tabs = [['overview', 'Overview'], ['members', 'Members'], ['payouts', 'Payouts'], ['account', 'Account']] as const;

export function CreatorDashboard() {
  const { data, error, loading, reload } = useLoad(fetchDashboard);
  const [tab, setTab] = useTab(tabs.map(t => t[0]));
  const [withdraw, setWithdraw] = useState<Amount | null>(null);
  return <Shell actions={<button className="btn btn--ghost btn--sm" onClick={signOut}>Log out</button>}>
    <div className="wrap cp-dash" aria-busy={loading}>
      {!data ? <section className="cp-state">{error ? <><ErrorNote>{error}</ErrorNote><button className="btn btn--ghost btn--sm" onClick={reload}>Try again</button></> : <p className="cp-note">Loading your dashboard…</p>}</section> : <>
        <div className="cp-dash__head"><h1 className="display">Hi, {data.creator.name.split(' ')[0]}</h1>
          <button className="btn btn--ghost btn--sm" onClick={reload} disabled={loading}><RefreshCw size={16} />{loading ? 'Refreshing…' : 'Refresh'}</button></div>
        <ErrorNote>{error}</ErrorNote>
        <Tabs value={tab} onChange={setTab} items={tabs} />
        {tab === 'overview' && <Overview d={data} onWithdraw={setWithdraw} />}
        {tab === 'members' && <Members d={data} />}
        {tab === 'payouts' && <Payouts d={data} toAccount={() => setTab('account')} onWithdraw={setWithdraw} />}
        {tab === 'account' && <Account onSaved={reload} />}
        {withdraw && <WithdrawDialog {...withdraw} onClose={() => setWithdraw(null)} toAccount={() => { setWithdraw(null); setTab('account'); }} onDone={() => { setWithdraw(null); setTab('payouts'); void reload(); }} />}
      </>}
    </div>
  </Shell>;
}

// Until the backend sends `terms`, the old single percentage still describes the deal.
const termsOf = (d: Dashboard): Terms => d.creator.terms ?? { type: 'percent', value: d.creator.revenueSharePct, currency: 'USD', basis: 'every', maxPayments: null };
const zero: Totals = { gross: 0, tax: 0, storeFee: 0, net: 0, earned: 0, pending: 0, payable: 0, paid: 0 };

interface Amount { currency: string; amount: number }
type OnWithdraw = (a: Amount) => void;

function Balances({ d, onWithdraw }: { d: Dashboard; onWithdraw: OnWithdraw }) {
  const terms = termsOf(d);
  const rows = Object.entries(d.totals).length ? Object.entries(d.totals) : [[terms.currency, zero] as [string, Totals]];
  return <>{rows.map(([cur, t]) => <div key={cur} className="cp-balances">
    <div><span>Pending</span><strong>{money(t.pending, cur)}</strong><p>Held {d.holdDays} days in case of refunds</p></div>
    <div className="is-ready"><span>Ready</span><strong>{money(t.payable, cur)}</strong>{d.withdrawals && t.payable > 0 ? <button className="btn btn--solid btn--sm" onClick={() => onWithdraw({ currency: cur, amount: t.payable })}>Withdraw</button> : <p>{t.requested ? `${money(t.requested, cur)} is on its way` : 'Yours to withdraw any time'}</p>}</div>
    <div><span>Paid</span><strong>{money(t.paid, cur)}</strong><p>Already sent to you</p></div>
  </div>)}</>;
}

function Overview({ d, onWithdraw }: { d: Dashboard; onWithdraw: OnWithdraw }) {
  const terms = termsOf(d), [from, setFrom] = useState<PlatformId>('tiktok');
  const active = d.codes.filter(c => c.isActive), main = active[0];
  const clicks = [...(d.clicks ?? [])].sort((a, b) => b.clicks - a.clicks), top = Math.max(1, ...clicks.map(c => c.clicks));
  return <>
    <Balances d={d} onWithdraw={onWithdraw} />
    <div className="cp-cols">
      <section className="cp-card"><h2>Share your code</h2>
        {!main ? <p className="cp-note">You don’t have an active code right now. Contact SetCraft to turn it back on.</p> : <>
          <div className="cp-code"><div><strong>{main.code}</strong><span>{main.discountPercent}% off for your followers</span></div><CopyButton text={main.code} label="Copy code" /></div>
          <Field label="Where will you post it?" hint="Each platform gets its own link, so you can see where your clicks come from.">{p => <select {...p} value={from} onChange={e => setFrom(e.target.value as PlatformId)}>{Object.entries(platforms).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}</Field>
          <div className="cp-linkbox"><span>{trackedLink(main.code, from).replace(/^https?:\/\//, '')}</span><CopyButton text={trackedLink(main.code, from)} label="Copy link" /></div>
        </>}
        <p className="cp-deal"><b>Your deal</b>{termsText(terms)}</p>
      </section>
      <section className="cp-card"><h2>Your followers so far</h2>
        <dl className="cp-funnel">
          {d.clicks && <div><dt>Opened your link</dt><dd>{clicks.reduce((s, c) => s + c.clicks, 0).toLocaleString()}</dd></div>}
          <div><dt>Used your code</dt><dd>{d.counts.signups.toLocaleString()}</dd></div>
          <div><dt>Paying members</dt><dd>{d.counts.paying.toLocaleString()}</dd></div>
          <div><dt>On a trial or not paid yet</dt><dd>{(d.counts.notPaidYet ?? d.counts.codeEnteredOnly).toLocaleString()}</dd></div>
          <div><dt>Refunded</dt><dd>{d.counts.refunded.toLocaleString()}</dd></div>
        </dl>
        {clicks.length > 0 && <><h3>Link opens by platform</h3><ul className="cp-bars">{clicks.map(c => <li key={c.platform}><span>{platforms[c.platform]}</span><i><b style={{ width: `${c.clicks / top * 100}%` }} /></i><em>{compact(c.clicks)}</em></li>)}</ul></>}
      </section>
    </div>
    {d.daily && <SignupChart daily={d.daily} />}
    {d.codes.length > 1 && <section className="cp-card"><h2>By code</h2><div className="cp-table-wrap"><table className="cp-table"><thead><tr><th>Code</th><th>Discount</th><th>Used</th><th>Paying</th></tr></thead><tbody>{d.codes.map(c => <tr key={c.code}><td><b>{c.code}</b>{!c.isActive && ' (off)'}</td><td>{c.discountPercent}%</td><td>{c.signups}</td><td>{c.paying}</td></tr>)}</tbody></table></div></section>}
    {terms.type === 'percent' && Object.entries(d.totals).map(([cur, t]) => <Calculation key={cur} cur={cur} t={t} share={terms.value} />)}
  </>;
}

/** Signups per day for the last 30 or 90 days. One series, so no legend; hover or tap a bar for its numbers. */
function SignupChart({ daily }: { daily: NonNullable<Dashboard['daily']> }) {
  const [range, setRange] = useState<30 | 90>(30);
  const [on, setOn] = useState<number | null>(null);
  const days = daily.slice(-range);
  const total = days.reduce((n, x) => n + x.signups, 0);
  const max = Math.max(1, ...days.map(x => x.signups));
  // An even top keeps the middle gridline on a whole number.
  const top = max <= 10 ? Math.ceil(max / 2) * 2 : Math.ceil(max / 10) * 10;
  const w = 100 / Math.max(1, days.length), gap = range === 30 ? 0.9 : 0.35;
  const day = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const hovered = on == null ? null : days[on];
  return <section className="cp-card">
    <div className="cp-chart__head">
      <div><h2>New members per day</h2><p className="cp-chart__total"><b>{total.toLocaleString()}</b> used your code in the last {range} days</p></div>
      <div className="cp-chart__range" role="group" aria-label="Time range">
        {([30, 90] as const).map(r => <button key={r} type="button" aria-pressed={range === r} onClick={() => { setRange(r); setOn(null); }}>{r} days</button>)}
      </div>
    </div>
    <div className="cp-chart__plot" onMouseLeave={() => setOn(null)}>
      <div className="cp-chart__axis" aria-hidden="true"><span>{top}</span><span>{top / 2}</span><span>0</span></div>
      <div className="cp-chart__area">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`${total} new members in the last ${range} days`}>
          {[0, 50, 100].map(y => <line key={y} x1="0" x2="100" y1={y} y2={y} className="cp-chart__grid" vectorEffect="non-scaling-stroke" />)}
          {days.map((x, i) => {
            const h = (x.signups / top) * 100;
            return <g key={x.date}>
              {x.signups > 0 && <rect x={i * w + gap / 2} width={Math.max(0.2, w - gap)} y={100 - h} height={h} rx={0.6} className={`cp-chart__bar${on === i ? ' is-on' : ''}`} />}
              <rect x={i * w} width={w} y={0} height={100} fill="transparent" onMouseEnter={() => setOn(i)} onClick={() => setOn(i)} />
            </g>;
          })}
        </svg>
        {hovered && on != null && <div className="cp-chart__tip" style={{ left: `${Math.min(88, Math.max(12, ((on + 0.5) / days.length) * 100))}%` }}>
          <strong>{day(hovered.date)}</strong><span>{hovered.signups} used your code</span><span>{hovered.paying} paying now</span>
        </div>}
      </div>
    </div>
    <div className="cp-chart__x" aria-hidden="true"><span>{days[0] ? day(days[0].date) : ''}</span><span>Today</span></div>
    {total === 0 && <p className="cp-note cp-chart__empty">Nobody used your code in this period yet. Share your link and new members show up here.</p>}
  </section>;
}

function Calculation({ cur, t, share }: { cur: string; t: Totals; share: number }) {
  return <section className="cp-card cp-card--slim"><h2>How your {cur} earnings add up</h2><dl className="cp-calc">
    <div><dt>Your members paid</dt><dd>{money(t.gross, cur)}</dd></div><div><dt>VAT or sales tax</dt><dd>{money(-t.tax, cur)}</dd></div><div><dt>App Store fee</dt><dd>{money(-t.storeFee, cur)}</dd></div>
    <div className="is-sum"><dt>Net revenue</dt><dd>{money(t.net, cur)}</dd></div><div className="is-sum"><dt>You earned</dt><dd>{money(t.earned, cur)}</dd></div>
  </dl><p className="cp-note">Your share is {share}% of the net revenue from payments your deal covers. Refunds are already taken out.</p></section>;
}

const earningLabel: Record<EarningStatus, [string, 'ok' | 'wait' | 'bad']> = { pending: ['Pending', 'wait'], ready: ['Ready', 'ok'], requested: ['On its way', 'ok'], paid: ['Paid', 'ok'], reversed: ['Removed, refunded', 'bad'] };
function Members({ d }: { d: Dashboard }) {
  const detailed = d.signups.some(s => s.earningStatus !== undefined);
  return <section className="cp-card"><h2>Members who used your code</h2><p className="cp-note">Names and emails stay private. Your earning starts when someone makes their first payment.</p>
    {d.signups.length === 0 ? <p className="cp-empty">Nobody has used your code yet. Copy your link from Overview and share it in your next post.</p> :
      <div className="cp-table-wrap"><table className="cp-table"><thead><tr><th>Joined</th><th>Code</th><th>Membership</th><th>Plan</th><th>Last payment</th><th>You earn</th>{detailed && <th>Earning</th>}</tr></thead>
        <tbody>{d.signups.map((s, i) => { const e = s.earningStatus ? earningLabel[s.earningStatus] : null; return <tr key={i}><td>{date(s.signedUpAt)}</td><td>{s.code}</td>
          <td><Pill tone={s.status === 'Paying' ? 'ok' : s.status === 'Refunded' ? 'bad' : 'wait'}>{s.status === 'Not paid yet' ? 'Trial or not paid yet' : s.status}</Pill></td><td>{s.plan ?? '–'}</td><td>{date(s.lastPaymentAt)}</td><td><b>{s.currency ? money(s.earned, s.currency) : '–'}</b></td>
          {detailed && <td>{e ? <Pill tone={e[1]}>{e[0]}{s.earningStatus === 'pending' && s.readyAt ? ` until ${date(s.readyAt)}` : ''}</Pill> : '–'}</td>}</tr>; })}</tbody></table></div>}
  </section>;
}

function Payouts({ d, toAccount, onWithdraw }: { d: Dashboard; toAccount: () => void; onWithdraw: OnWithdraw }) {
  return <>
    <Balances d={d} onWithdraw={onWithdraw} />
    <p className="cp-note">Withdraw your ready balance any day you like. The money goes to the account in <button className="textlink" onClick={toAccount}>your payout details</button>.</p>
    {d.monthly.length > 0 && <section className="cp-card"><h2>Earned by month</h2><div className="cp-table-wrap"><table className="cp-table"><thead><tr><th>Month</th><th>Payments from members</th><th>You earned</th></tr></thead><tbody>{d.monthly.map(m => <tr key={m.month + m.currency}><td>{monthName(m.month)}</td><td>{m.payments}</td><td><b>{money(m.earned, m.currency)}</b></td></tr>)}</tbody></table></div></section>}
    {d.withdrawals && <section className="cp-card"><h2>Your withdrawals</h2>{d.withdrawals.length === 0 ? <p className="cp-empty">No withdrawals yet. As soon as an earning is ready, you can withdraw it here.</p> : <div className="cp-table-wrap"><table className="cp-table"><thead><tr><th>Asked on</th><th>Amount</th><th>Status</th><th>Reference</th></tr></thead><tbody>{d.withdrawals.map(w => <tr key={w.id}><td>{date(w.requestedAt)}</td><td><b>{money(w.amount, w.currency)}</b></td><td>{w.status === 'paid' ? <Pill tone="ok">Paid {date(w.paidAt)}</Pill> : <Pill>On its way</Pill>}</td><td>{w.reference || '–'}</td></tr>)}</tbody></table></div>}</section>}
  </>;
}

function WithdrawDialog({ currency, amount, onClose, onDone, toAccount }: Amount & { onClose: () => void; onDone: () => void; toAccount: () => void }) {
  const { data, error } = useLoad(fetchProfile);
  const [failed, setFailed] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const method = data?.payoutMethod;
  const go = async () => { setBusy(true); setFailed(null); try { await requestWithdrawal(currency, amount); onDone(); } catch (e) { setFailed(message(e)); setBusy(false); } };
  return <Dialog title={`Withdraw ${money(amount, currency)}`} onClose={onClose}>
    {error ? <ErrorNote>{error}</ErrorNote> : !data ? <p className="cp-note">Checking your payout details…</p>
      : method ? <><p className="cp-quote"><b>Goes to your {payoutMethods[method.type].name}</b>{method.account}</p><p className="cp-note cp-dialog__after">We send each withdrawal by hand. You’ll see it here as paid once the money is sent.</p></>
        : <p>First tell us where to send the money. It takes a few seconds.</p>}
    <ErrorNote>{failed}</ErrorNote>
    <div className="cp-dialog__actions"><button className="btn btn--ghost btn--sm" onClick={onClose}>Cancel</button>
      {data && (method ? <button className="btn btn--solid btn--sm" onClick={go} disabled={busy}>{busy ? 'Asking…' : `Withdraw ${money(amount, currency)}`}</button> : <button className="btn btn--solid btn--sm" onClick={toAccount}>Add payout details</button>)}</div>
  </Dialog>;
}

function Account({ onSaved }: { onSaved: () => void }) {
  const { data, setData, error, reload } = useLoad(fetchProfile);
  if (!data) return error ? <section className="cp-state"><ErrorNote>{error}</ErrorNote><button className="btn btn--ghost btn--sm" onClick={reload}>Try again</button></section> : <p className="cp-note">Loading your account…</p>;
  return <div className="cp-cols"><ProfileForm p={data} onSaved={p => { setData(p); onSaved(); }} /><div className="cp-stack"><PayoutForm p={data} onSaved={setData} /><PasswordForm /></div></div>;
}

/** Busy, error and "saved" handling shared by the three account forms. */
function useSave() {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [saved, setSaved] = useState(false);
  const run = async (job: () => Promise<void>) => { setBusy(true); setError(null); setSaved(false); try { await job(); setSaved(true); } catch (e) { setError(message(e)); } finally { setBusy(false); } };
  return { busy, error, setError, saved, run };
}
const Save = ({ s, label }: { s: ReturnType<typeof useSave>; label: string }) => <><ErrorNote>{s.error}</ErrorNote><div className="cp-save"><button className="btn btn--solid btn--sm" type="submit" disabled={s.busy}>{s.busy ? 'Saving…' : label}</button><span role="status">{s.saved ? 'Saved' : ''}</span></div></>;

function ProfileForm({ p, onSaved }: { p: Profile; onSaved: (p: Profile) => void }) {
  const [v, setV] = useState({ name: p.name, country: p.country, contactMethod: p.contactMethod, contactValue: p.contactValue });
  const s = useSave();
  const submit = (e: FormEvent) => { e.preventDefault(); if (!v.name.trim() || !v.contactValue.trim()) { s.setError('Enter your name and contact details.'); return; } void s.run(async () => onSaved(await updateProfile({ ...v, name: v.name.trim(), contactValue: v.contactValue.trim() }))); };
  return <form className="cp-card" onSubmit={submit} noValidate><h2>Profile</h2>
    <Field label="Name">{a => <input {...a} type="text" autoComplete="name" value={v.name} onChange={e => setV({ ...v, name: e.target.value })} />}</Field>
    <Field label="Email" hint="You log in with this address. Contact SetCraft to change it.">{a => <input {...a} type="email" value={p.email} readOnly />}</Field>
    <Field label="Country">{a => <select {...a} autoComplete="country" value={v.country} onChange={e => setV({ ...v, country: e.target.value })}>{countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>}</Field>
    <Choice legend="Best way to reach you" value={v.contactMethod} options={Object.entries(contactMethods) as [ContactMethod, string][]} onChange={m => setV({ ...v, contactMethod: m, contactValue: m === 'email' ? p.email : '' })} />
    {v.contactMethod !== 'email' && <Field label={v.contactMethod === 'whatsapp' || v.contactMethod === 'sms' ? 'Number, with country code' : 'Username'}>{a => <input {...a} type="text" autoCapitalize="none" value={v.contactValue} onChange={e => setV({ ...v, contactValue: e.target.value })} />}</Field>}
    <Save s={s} label="Save profile" />
  </form>;
}

function PayoutForm({ p, onSaved }: { p: Profile; onSaved: (p: Profile) => void }) {
  const [type, setType] = useState<PayoutMethodType>(p.payoutMethod?.type ?? 'paypal');
  const [account, setAccount] = useState(p.payoutMethod?.account ?? ''), [password, setPassword] = useState('');
  const s = useSave(), m = payoutMethods[type];
  const submit = (e: FormEvent) => { e.preventDefault(); if (account.trim().length < 3 || !password) { s.setError(`Enter your ${m.label} and your current password.`); return; } void s.run(async () => { onSaved(await savePayoutMethod({ type, account: account.trim() }, password)); setPassword(''); }); };
  return <form className="cp-card" onSubmit={submit} noValidate><h2>Payout details</h2>
    {!p.payoutMethod && <p className="cp-warn">Add these so you can withdraw your earnings.</p>}
    <Choice legend="Get paid with" value={type} options={(Object.entries(payoutMethods) as [PayoutMethodType, { name: string }][]).map(([k, x]) => [k, x.name] as const)} onChange={t => { setType(t); setAccount(t === p.payoutMethod?.type ? p.payoutMethod.account : ''); }} />
    <Field label={m.label} hint="Never enter a card number, bank password or PIN here.">{a => <input {...a} type="text" autoCapitalize="none" autoComplete="off" placeholder={m.placeholder} value={account} onChange={e => setAccount(e.target.value)} />}</Field>
    <Field label="Current SetCraft password" hint="We ask so nobody else can redirect your money. Only use Google to log in? Set a password first with “Forgot your password?” on the login page.">{a => <input {...a} type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />}</Field>
    <Save s={s} label="Save payout details" />
  </form>;
}

function PasswordForm() {
  const [current, setCurrent] = useState(''), [next, setNext] = useState('');
  const s = useSave();
  const submit = (e: FormEvent) => {
    e.preventDefault(); const bad = !current ? 'Enter your current password.' : passwordError(next); if (bad) { s.setError(bad); return; }
    void s.run(async () => { const r = await changePassword(current, next); session.set({ token: r.token, role: 'creator' }); setCurrent(''); setNext(''); });
  };
  return <form className="cp-card" onSubmit={submit} noValidate><h2>Change password</h2>
    <Field label="Current password">{a => <input {...a} type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} />}</Field>
    <Field label="New password" hint="At least 10 characters. This logs you out on other devices.">{a => <input {...a} type="password" autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} />}</Field>
    <Save s={s} label="Change password" />
  </form>;
}
