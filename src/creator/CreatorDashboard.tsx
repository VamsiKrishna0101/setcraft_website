import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchDashboard, fetchProfile, requestWithdrawal } from './api';
import { compact, date, money, monthName, payoutMethods, platforms, termsText } from './format';
import type { Dashboard, EarningStatus, Terms, Totals } from './types';
import { CopyButton, Dialog, ErrorNote, message, Pill, Shell, signOut, Tabs, useLoad, useTab } from './ui';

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
        {tab === 'payouts' && <Payouts d={data} onWithdraw={setWithdraw} />}
        {tab === 'account' && <Account d={data} />}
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
  const terms = termsOf(d);
  const active = d.codes.filter(c => c.isActive), main = active[0];
  const clicks = [...(d.clicks ?? [])].sort((a, b) => b.clicks - a.clicks), top = Math.max(1, ...clicks.map(c => c.clicks));
  return <>
    <Balances d={d} onWithdraw={onWithdraw} />
    <div className="cp-cols">
      <section className="cp-card"><h2>Share your code</h2>
        {!main ? <p className="cp-note">You don’t have an active code right now. Contact SetCraft to turn it back on.</p> : <>
          <div className="cp-code"><div><strong>{main.code}</strong><span>{main.discountPercent}% off for your followers</span></div><CopyButton text={main.code} label="Copy code" /></div>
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

function Payouts({ d, onWithdraw }: { d: Dashboard; onWithdraw: OnWithdraw }) {
  return <>
    <Balances d={d} onWithdraw={onWithdraw} />
    <p className="cp-note">Earnings become ready {d.holdDays} days after each payment. SetCraft sends your payouts and will contact you to set up how you get paid.</p>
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

/**
 * Read-only for now: the backend has no profile, payout-details or password endpoints yet.
 * Creators sign in with their SetCraft app account, so the password is changed in the app.
 */
function Account({ d }: { d: Dashboard }) {
  const terms = termsOf(d);
  return <div className="cp-cols">
    <section className="cp-card"><h2>Your account</h2>
      <p className="cp-deal"><b>Name</b>{d.creator.name}</p>
      <p className="cp-deal"><b>Email</b>{d.creator.email}</p>
      <p className="cp-note">You log in with your SetCraft app email and password. To change your password, use the SetCraft app. To change your email, contact SetCraft.</p>
    </section>
    <section className="cp-card"><h2>Your deal</h2>
      <p className="cp-deal"><b>Your code{d.codes.length > 1 ? 's' : ''}</b>{d.codes.map(c => `${c.code} (${c.discountPercent}% off${c.isActive ? '' : ', off'})`).join(', ')}</p>
      <p className="cp-deal"><b>What you earn</b>{termsText(terms)}</p>
      <p className="cp-note">SetCraft sends your payouts. We will contact you to set up how you get paid.</p>
    </section>
  </div>;
}
