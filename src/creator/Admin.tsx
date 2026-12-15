import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { acceptApplication, fetchApplications, fetchCreators, fetchWithdrawals, markPaid, rejectApplication, renewInvite, saveAdminNote, updateCreator } from './api';
import { countryName } from './countries';
import { cleanCode, compact, contactMethods, date, experiences, money, payoutMethods, platforms, suggestCode, termsText, trackedLink } from './format';
import type { AdminCreator, Application, ApplicationFilters, Invite, Terms, WithdrawalRequest } from './types';
import { Choice, CopyButton, Dialog, ErrorNote, Field, message, Pill, Shell, signOut, Tabs, useLoad, useTab } from './ui';

const tabs = ['applications', 'creators', 'withdrawals'] as const;
const noFilters: ApplicationFilters = { status: 'new', search: '', platform: 'all', experience: 'all', minFollowers: 0, minViews: 0, days: 0, sort: 'score', page: 1 };

export function Admin() {
  const [tab, setTab] = useTab(tabs);
  const [waiting, setWaiting] = useState<number | null>(null), [toPay, setToPay] = useState<number | null>(null);
  return <Shell actions={<button className="btn btn--ghost btn--sm" onClick={signOut}>Log out</button>}>
    <div className="wrap cp-dash">
      <div className="cp-dash__head"><h1 className="display">Creator program</h1></div>
      <Tabs value={tab} onChange={setTab} items={[['applications', <>Applications{waiting ? <b>{waiting}</b> : null}</>], ['creators', 'Creators'], ['withdrawals', <>Withdrawals{toPay ? <b>{toPay}</b> : null}</>]]} />
      {tab === 'applications' && <Applications onCount={(n, w) => { setWaiting(n); if (w !== undefined) setToPay(w); }} />}
      {tab === 'creators' && <Creators />}
      {tab === 'withdrawals' && <Withdrawals onCount={setToPay} />}
    </div>
  </Shell>;
}

/* ───────── Applications ───────── */
function Applications({ onCount }: { onCount: (applications: number, withdrawals?: number) => void }) {
  const [f, setF] = useState(noFilters);
  const { data, error, loading, reload } = useLoad(async () => { const r = await fetchApplications(f); onCount(r.newCount, r.withdrawalCount); return r; });
  const [accepting, setAccepting] = useState<Application | null>(null);
  const [rejecting, setRejecting] = useState<Application | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } const t = setTimeout(() => void reload(), 250); return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f]);
  const set = <K extends keyof ApplicationFilters>(k: K, v: ApplicationFilters[K]) => setF(x => ({ ...x, page: 1, [k]: v }));
  const filtered = (['search', 'platform', 'experience', 'minFollowers', 'minViews', 'days'] as const).some(k => f[k] !== noFilters[k]);
  const pages = data ? Math.ceil(data.total / data.pageSize) : 1;

  return <section aria-busy={loading}>
    <Choice hideLegend legend="Show" value={f.status} options={[['new', 'New'], ['accepted', 'Accepted'], ['rejected', 'Rejected'], ['all', 'All']]} onChange={v => set('status', v)} />
    <div className="ca-filters">
      <label className="ca-search"><span className="sr-only">Search name, email or username</span><Search size={17} aria-hidden="true" /><input type="search" placeholder="Name, email or username" value={f.search} onChange={e => set('search', e.target.value)} /></label>
      <label><span>Platform</span><select value={f.platform} onChange={e => set('platform', e.target.value as ApplicationFilters['platform'])}><option value="all">Any</option>{Object.entries(platforms).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <label><span>Followers</span><select value={f.minFollowers} onChange={e => set('minFollowers', Number(e.target.value))}>{[0, 1e3, 1e4, 5e4, 1e5].map(n => <option key={n} value={n}>{n ? `${compact(n)} or more` : 'Any'}</option>)}</select></label>
      <label><span>Views per post</span><select value={f.minViews} onChange={e => set('minViews', Number(e.target.value))}>{[0, 1e3, 5e3, 2e4, 5e4].map(n => <option key={n} value={n}>{n ? `${compact(n)} or more` : 'Any'}</option>)}</select></label>
      <label><span>Experience</span><select value={f.experience} onChange={e => set('experience', e.target.value as ApplicationFilters['experience'])}><option value="all">Any</option>{Object.entries(experiences).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <label><span>Applied</span><select value={f.days} onChange={e => set('days', Number(e.target.value))}><option value={0}>Any time</option><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></label>
      <label><span>Sort by</span><select value={f.sort} onChange={e => set('sort', e.target.value as ApplicationFilters['sort'])}><option value="score">Best rank</option><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="followers">Most followers</option><option value="views">Most views</option></select></label>
    </div>
    <ErrorNote>{error}</ErrorNote>
    {error && !data && <button className="btn btn--ghost btn--sm" onClick={reload}>Try again</button>}
    {!data && loading && <p className="cp-note">Loading applications…</p>}
    {data && <>
      <p className="cp-note ca-count" role="status">{data.total === 1 ? '1 application' : `${data.total} applications`}{filtered && <button className="cp-link" onClick={() => setF({ ...noFilters, status: f.status, sort: f.sort })}>Clear filters</button>}</p>
      {data.items.length === 0 ? <p className="cp-empty">{filtered ? 'No applications match these filters.' : f.status === 'new' ? 'You’re all caught up. New applications land here.' : 'Nothing here yet.'}</p>
        : <ul className="ca-list">{data.items.map(a => <ApplicationRow key={a.id} a={a} onAccept={() => setAccepting(a)} onReject={() => setRejecting(a)} />)}</ul>}
      {pages > 1 && <div className="ca-pages"><button className="btn btn--ghost btn--sm" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Previous</button><span>Page {f.page} of {pages}</span><button className="btn btn--ghost btn--sm" disabled={f.page >= pages} onClick={() => setF({ ...f, page: f.page + 1 })}>Next</button></div>}
    </>}
    {accepting && <AcceptDialog a={accepting} onClose={() => setAccepting(null)} onDone={i => { setAccepting(null); setInvite(i); void reload(); }} />}
    {rejecting && <RejectDialog a={rejecting} onClose={() => setRejecting(null)} onDone={() => { setRejecting(null); void reload(); }} />}
    {invite && <InviteDialog invite={invite} onClose={() => setInvite(null)} />}
  </section>;
}

// Links come from applicants: only ordinary web addresses may become clickable.
const safeUrl = (u: string) => { try { return /^https?:$/.test(new URL(u).protocol) ? u : null; } catch { return null; } };

function ApplicationRow({ a, onAccept, onReject }: { a: Application; onAccept: () => void; onReject: () => void }) {
  const [note, setNote] = useState(a.adminNote), [noteState, setNoteState] = useState<string | null>(null);
  const save = async () => { if (note === a.adminNote) return; try { await saveAdminNote(a.id, note); a.adminNote = note; setNoteState('Note saved'); } catch (e) { setNoteState(message(e)); } };
  return <li><details>
    <summary>
      <span className="ca-score" title="Rank out of 100, from followers, views, engagement and experience"><b>{a.score}</b><span className="sr-only"> out of 100</span></span>
      <span className="ca-who"><b>{a.name}</b><span>{a.channels.map(c => platforms[c.platform]).join(', ')}, {countryName(a.country)}</span></span>
      <span className="ca-num"><b>{compact(a.followers)}</b><span>followers</span></span>
      <span className="ca-num"><b>{compact(a.avgViews)}</b><span>views</span></span>
      <span className="ca-when">{a.status !== 'new' ? <Pill tone={a.status === 'accepted' ? 'ok' : 'bad'}>{a.status === 'accepted' ? 'Accepted' : 'Rejected'}</Pill> : !a.emailVerified ? <Pill>Email not confirmed</Pill> : a.earningsPreference === 'custom' || a.questions ? <Pill>Has a request</Pill> : null}<span>{date(a.createdAt)}</span></span>
    </summary>
    <div className="ca-detail">
      <div><h3>Channels</h3><ul>{a.channels.map((c, i) => { const url = safeUrl(c.url); return <li key={i}>{url ? <a className="textlink" href={url} target="_blank" rel="noopener noreferrer nofollow">{platforms[c.platform]}: {c.handle} <ExternalLink size={13} /></a> : `${platforms[c.platform]}: ${c.handle}`}<span>{c.followers.toLocaleString()} followers, {c.avgViews.toLocaleString()} views per post</span></li>; })}</ul>
        <h3>Experience</h3><p>{experiences[a.experience]}</p></div>
      <div><h3>What they want to earn</h3><p>{a.earningsPreference === 'custom' ? a.earningsNote : 'Open to your offer'}</p><h3>Questions and requests</h3><p>{a.questions || 'None'}</p></div>
      <div><h3>Contact</h3><p>{a.email}<br />{a.emailVerified ? 'Email confirmed' : 'Email not confirmed yet'}</p>{a.contactMethod !== 'email' && <p>Prefers {contactMethods[a.contactMethod]}: {a.contactValue}</p>}
        <label className="cp-field"><span>Private note</span><textarea rows={2} maxLength={1000} value={note} onChange={e => { setNote(e.target.value); setNoteState(null); }} onBlur={save} /></label><p className="cp-note" role="status">{noteState}</p></div>
      {a.status === 'new' && <div className="ca-actions"><button className="btn btn--solid btn--sm" onClick={onAccept}>Accept</button><button className="btn btn--ghost btn--sm" onClick={onReject}>Reject</button></div>}
    </div>
  </details></li>;
}

/* ───────── Earning terms ───────── */
interface TermsDraft { type: Terms['type']; value: string; currency: string; basis: Terms['basis']; max: string }
const draftOf = (t: Terms): TermsDraft => ({ type: t.type, value: String(t.value), currency: t.currency, basis: t.basis, max: t.maxPayments ? String(t.maxPayments) : '' });
function readTerms(d: TermsDraft): Terms | string {
  const value = Number(d.value), max = d.max.trim() ? Number(d.max) : null;
  if (!d.value.trim() || !(value > 0)) return 'Enter how much they earn.';
  if (d.type === 'percent' && value > 100) return 'A share can’t be more than 100%.';
  if (d.type === 'fixed' && Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) return 'Use at most two decimals.';
  if (d.basis === 'every' && max !== null && !(Number.isInteger(max) && max > 0)) return 'The payment limit must be a whole number, or empty.';
  return { type: d.type, value, currency: d.currency, basis: d.basis, maxPayments: d.basis === 'every' ? max : null };
}
function TermsEditor({ d, onChange }: { d: TermsDraft; onChange: (d: TermsDraft) => void }) {
  const t = readTerms(d);
  return <>
    <Choice legend="How they earn" value={d.type} options={[['fixed', 'Fixed amount'], ['percent', 'Share of revenue']]} onChange={type => onChange({ ...d, type, value: type === 'fixed' ? '5' : '25' })} />
    <div className="cp-row">
      <Field label={d.type === 'fixed' ? 'Amount' : 'Share, in %'}>{p => <input {...p} type="text" inputMode="decimal" value={d.value} onChange={e => onChange({ ...d, value: e.target.value.replace(',', '.') })} />}</Field>
      {d.type === 'fixed' && <Field label="Currency">{p => <select {...p} value={d.currency} onChange={e => onChange({ ...d, currency: e.target.value })}>{['USD', 'EUR', 'GBP', 'INR'].map(c => <option key={c}>{c}</option>)}</select>}</Field>}
    </div>
    <Choice legend="For which payments" value={d.basis} options={[['first', 'First payment only'], ['every', 'Renewals too']]} onChange={basis => onChange({ ...d, basis })} />
    {d.basis === 'every' && <Field label="Stop after this many payments per member" optional hint="12 on a monthly plan is one year. Empty means no limit.">{p => <input {...p} type="text" inputMode="numeric" value={d.max} onChange={e => onChange({ ...d, max: e.target.value })} />}</Field>}
    <p className="cp-deal" aria-live="polite"><b>They will see</b>{typeof t === 'string' ? t : termsText(t)}</p>
  </>;
}

function AcceptDialog({ a, onClose, onDone }: { a: Application; onClose: () => void; onDone: (i: Invite) => void }) {
  const [discount, setDiscount] = useState('20');
  const [code, setCode] = useState(() => suggestCode(a.name, 20)), [touched, setTouched] = useState(false);
  const [terms, setTerms] = useState<TermsDraft>({ type: 'fixed', value: '5', currency: 'USD', basis: 'first', max: '' });
  const [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = readTerms(terms), pct = Number(discount);
    if (code.length < 4) { setError('The code needs at least 4 letters or numbers.'); return; }
    if (!Number.isInteger(pct) || pct < 1 || pct > 90) { setError('The discount must be a whole number from 1 to 90.'); return; }
    if (typeof t === 'string') { setError(t); return; }
    setBusy(true); setError(null);
    try { onDone(await acceptApplication(a.id, { code, discountPercent: pct, terms: t })); } catch (x) { setError(message(x)); setBusy(false); }
  };
  return <Dialog title={`Accept ${a.name}`} onClose={onClose}><form onSubmit={submit} noValidate>
    {!a.emailVerified && <p className="cp-warn">This email isn’t confirmed yet. Check that it’s really them before you accept.</p>}
    {a.earningsPreference === 'custom' && <p className="cp-quote"><b>They asked for</b>{a.earningsNote}</p>}
    <div className="cp-row">
      <Field label="Code">{p => <input {...p} type="text" className="cp-input--code" autoCapitalize="characters" value={code} onChange={e => { setCode(cleanCode(e.target.value)); setTouched(true); }} />}</Field>
      <Field label="Follower discount, in %">{p => <input {...p} type="text" inputMode="numeric" value={discount} onChange={e => { const v = e.target.value.replace(/\D/g, ''); setDiscount(v); if (!touched) setCode(suggestCode(a.name, Number(v))); }} />}</Field>
    </div>
    <TermsEditor d={terms} onChange={setTerms} />
    <ErrorNote>{error}</ErrorNote>
    <div className="cp-dialog__actions"><button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>Cancel</button><button className="btn btn--solid btn--sm" type="submit" disabled={busy}>{busy ? 'Accepting…' : 'Accept and create code'}</button></div>
  </form></Dialog>;
}

function RejectDialog({ a, onClose, onDone }: { a: Application; onClose: () => void; onDone: () => void }) {
  const [email, setEmail] = useState(true), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { await rejectApplication(a.id, email); onDone(); } catch (e) { setError(message(e)); setBusy(false); } };
  return <Dialog title={`Reject ${a.name}?`} onClose={onClose}>
    <p className="cp-note">You can still find this application under Rejected.</p>
    <label className="cp-check"><input type="checkbox" checked={email} onChange={e => setEmail(e.target.checked)} />Email them a polite no</label>
    <ErrorNote>{error}</ErrorNote>
    <div className="cp-dialog__actions"><button className="btn btn--ghost btn--sm" onClick={onClose}>Cancel</button><button className="btn btn--solid btn--sm" onClick={go} disabled={busy}>{busy ? 'Rejecting…' : 'Reject'}</button></div>
  </Dialog>;
}

function InviteDialog({ invite: i, onClose }: { invite: Invite; onClose: () => void }) {
  const text = `Hi ${i.name.split(' ')[0]}, you’re in! Welcome to Mochi’s Crew 🧡\n\nYou’re now part of SetCraft Creators.\n\nYour code: ${i.code}\nYour link: ${trackedLink(i.code)}\n\nSet your password here to open your dashboard (the link works once, until ${date(i.expiresAt)}):\n${i.inviteUrl}\n\nYou log in with ${i.email}.`;
  const t = encodeURIComponent(text), phone = i.contactValue.replace(/\D/g, ''), handle = encodeURIComponent(i.contactValue.replace(/^@/, ''));
  const open = { whatsapp: ['Open WhatsApp', `https://wa.me/${phone}?text=${t}`], sms: ['Open Messages', `sms:+${phone}?&body=${t}`], instagram: ['Open Instagram profile', `https://www.instagram.com/${handle}`], tiktok: ['Open TikTok profile', `https://www.tiktok.com/@${handle}`], telegram: ['Open Telegram', `https://t.me/${handle}`], email: null }[i.contactMethod];
  return <Dialog title={`${i.code} is ready`} onClose={onClose}>
    <p className="cp-note">Send this to {i.name}. The password link is only for them, so don’t post it publicly.</p>
    <pre className="cp-message">{text}</pre>
    <div className="cp-share"><CopyButton text={text} label="Copy message" className="btn btn--solid btn--sm" />
      {open && <a className="btn btn--ghost btn--sm" href={open[1]} target="_blank" rel="noopener noreferrer">{open[0]}</a>}
      <a className="btn btn--ghost btn--sm" href={`mailto:${i.email}?subject=${encodeURIComponent('Welcome to Mochi’s Crew: your SetCraft creator code')}&body=${t}`}>Open email</a></div>
    {(i.contactMethod === 'instagram' || i.contactMethod === 'tiktok' || i.contactMethod === 'telegram') && <p className="cp-note">{contactMethods[i.contactMethod]} can’t fill in the message for you. Copy it first, then paste it there.</p>}
  </Dialog>;
}

/* ───────── Creators ───────── */
function Creators() {
  const { data, setData, error, reload } = useLoad(fetchCreators);
  const [search, setSearch] = useState(''), [editing, setEditing] = useState<AdminCreator | null>(null), [invite, setInvite] = useState<Invite | null>(null), [failed, setFailed] = useState<string | null>(null);
  if (!data) return error ? <section className="cp-state"><ErrorNote>{error}</ErrorNote><button className="btn btn--ghost btn--sm" onClick={reload}>Try again</button></section> : <p className="cp-note">Loading creators…</p>;
  const shown = data.filter(c => `${c.name} ${c.email} ${c.code}`.toLowerCase().includes(search.toLowerCase()));
  const sum = (f: (c: AdminCreator) => number) => data.reduce((s, c) => s + f(c), 0).toLocaleString();
  const again = async (c: AdminCreator) => { setFailed(null); try { setInvite(await renewInvite(c.id)); } catch (e) { setFailed(message(e)); } };
  return <section>
    <dl className="ca-sums"><div><dt>Active creators</dt><dd>{data.filter(c => c.isActive).length}</dd></div><div><dt>Link opens</dt><dd>{sum(c => c.clicks)}</dd></div><div><dt>Codes used</dt><dd>{sum(c => c.signups)}</dd></div><div><dt>Paying members</dt><dd>{sum(c => c.paying)}</dd></div><div><dt>Refunded</dt><dd>{sum(c => c.refunded)}</dd></div></dl>
    <div className="ca-filters"><label className="ca-search"><span className="sr-only">Search creators</span><Search size={17} aria-hidden="true" /><input type="search" placeholder="Name, email or code" value={search} onChange={e => setSearch(e.target.value)} /></label></div>
    <ErrorNote>{failed}</ErrorNote>
    {shown.length === 0 ? <p className="cp-empty">{data.length ? 'No creators match your search.' : 'No creators yet. Accept an application to add the first one.'}</p> :
      <div className="cp-table-wrap cp-card"><table className="cp-table"><thead><tr><th>Creator</th><th>Code</th><th>Deal</th><th>Opens</th><th>Used</th><th>Paying</th><th>Refunded</th><th>Pending</th><th>Ready</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{shown.map(c => <tr key={c.id}><td><b>{c.name}</b><small>{c.email}</small>{!c.hasSetPassword && <Pill>Hasn’t set a password</Pill>}</td><td><b>{c.code}</b><small>{c.isActive ? `${c.discountPercent}% off` : 'Turned off'}</small></td><td className="is-wrap">{termsText(c.terms)}</td><td>{c.clicks.toLocaleString()}</td><td>{c.signups}</td><td>{c.paying}</td><td>{c.refunded}</td>
          {(['pending', 'payable'] as const).map(k => <td key={k}>{c.balances.filter(b => b[k] > 0).map(b => <div key={b.currency}>{money(b[k], b.currency)}</div>)}{!c.balances.some(b => b[k] > 0) && '–'}</td>)}
          <td><div className="ca-rowbtns"><button className="btn btn--ghost btn--sm" onClick={() => setEditing(c)}>Edit</button>{!c.hasSetPassword && <button className="btn btn--ghost btn--sm" onClick={() => again(c)}>New invite</button>}</div></td></tr>)}</tbody></table></div>}
    {editing && <EditDialog c={editing} onClose={() => setEditing(null)} onDone={c => { setEditing(null); setData(data.map(x => x.id === c.id ? c : x)); }} />}
    {invite && <InviteDialog invite={invite} onClose={() => setInvite(null)} />}
  </section>;
}

function EditDialog({ c, onClose, onDone }: { c: AdminCreator; onClose: () => void; onDone: (c: AdminCreator) => void }) {
  const [terms, setTerms] = useState(() => draftOf(c.terms)), [active, setActive] = useState(c.isActive), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); const t = readTerms(terms); if (typeof t === 'string') { setError(t); return; } setBusy(true); try { onDone(await updateCreator(c.id, { terms: t, isActive: active })); } catch (x) { setError(message(x)); setBusy(false); } };
  return <Dialog title={`Edit ${c.name}`} onClose={onClose}><form onSubmit={submit} noValidate>
    <TermsEditor d={terms} onChange={setTerms} />
    <p className="cp-note">A new deal applies to members who join after you save. Existing members keep the old one.</p>
    <label className="cp-check"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} /><span>{c.code} is on. New people can use it.</span></label>
    <ErrorNote>{error}</ErrorNote>
    <div className="cp-dialog__actions"><button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>Cancel</button><button className="btn btn--solid btn--sm" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></div>
  </form></Dialog>;
}

/* ───────── Withdrawals ───────── */
function Withdrawals({ onCount }: { onCount: (n: number) => void }) {
  const { data, error, reload } = useLoad(async () => { const r = await fetchWithdrawals(); onCount(r.requests.length); return r; });
  const [paying, setPaying] = useState<WithdrawalRequest | null>(null);
  if (!data) return error ? <section className="cp-state"><ErrorNote>{error}</ErrorNote><button className="btn btn--ghost btn--sm" onClick={reload}>Try again</button></section> : <p className="cp-note">Loading withdrawals…</p>;
  return <>
    <ErrorNote>{error}</ErrorNote>
    <section className="cp-card"><h2>Waiting for you to pay</h2><p className="cp-note">Send the money from PayPal, Wise or UPI yourself, then record it here. SetCraft doesn’t move money.</p>
      {data.requests.length === 0 ? <p className="cp-empty">Nobody is waiting. Requests appear here when a creator withdraws their ready balance.</p> : <div className="cp-table-wrap"><table className="cp-table"><thead><tr><th>Creator</th><th>Amount</th><th>Payments</th><th>Asked on</th><th>Send to</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{data.requests.map(x => <tr key={x.id}><td><b>{x.name}</b><small>{x.email}</small></td><td><b>{money(x.amount, x.currency)}</b></td><td>{x.subscriptions}</td><td>{date(x.requestedAt)}</td><td>{payoutMethods[x.payoutMethod.type].name}<small>{x.payoutMethod.account}</small></td>
          <td><div className="ca-rowbtns"><CopyButton text={x.payoutMethod.account} label="Copy account" /><button className="btn btn--solid btn--sm" onClick={() => setPaying(x)}>Record payment</button></div></td></tr>)}</tbody></table></div>}
    </section>
    <section className="cp-card"><h2>Payment history</h2>{data.history.length === 0 ? <p className="cp-empty">No payments recorded yet.</p> : <div className="cp-table-wrap"><table className="cp-table"><thead><tr><th>Paid on</th><th>Creator</th><th>Amount</th><th>Reference</th></tr></thead><tbody>{data.history.map(h => <tr key={h.id}><td>{date(h.paidAt)}</td><td>{h.creatorName}</td><td><b>{money(h.amount, h.currency)}</b></td><td>{h.reference}</td></tr>)}</tbody></table></div>}</section>
    {paying && <PayDialog request={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); void reload(); }} />}
  </>;
}

function PayDialog({ request: due, onClose, onDone }: { request: WithdrawalRequest; onClose: () => void; onDone: () => void }) {
  const [reference, setReference] = useState(''), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); if (!reference.trim()) { setError('Enter the transaction ID, so you can find this payment later.'); return; } setBusy(true); try { await markPaid(due.id, reference.trim()); onDone(); } catch (x) { setError(message(x)); setBusy(false); } };
  return <Dialog title={`Record ${money(due.amount, due.currency)} to ${due.name}`} onClose={onClose}><form onSubmit={submit} noValidate>
    <p className="cp-note">Only do this after you’ve sent the money. {due.name} will see it as paid.</p>
    <Field label="Transaction ID">{p => <input {...p} type="text" autoComplete="off" value={reference} onChange={e => setReference(e.target.value)} />}</Field>
    <ErrorNote>{error}</ErrorNote>
    <div className="cp-dialog__actions"><button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>Cancel</button><button className="btn btn--solid btn--sm" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Mark as paid'}</button></div>
  </form></Dialog>;
}
