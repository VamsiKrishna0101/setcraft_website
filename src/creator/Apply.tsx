import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Mochi } from '../components/mochi/Mochi';
import { site } from '../config/site';
import { resendVerification, submitApplication, verifyApplication } from './api';
import { countries, guessCountry } from './countries';
import { contactMethods, experiences, isEmail, parseCount, platforms, readProfileLink } from './format';
import type { ApplicationInput, ContactMethod, Experience, PlatformId } from './types';
import { Bubble, Choice, ErrorNote, Field, message, PublicActions, Shell } from './ui';

interface DraftChannel { platform: PlatformId; handle: string; url: string; followers: string; views: string }
interface Draft extends Omit<ApplicationInput, 'channels' | 'experience'> { channels: DraftChannel[]; experience: Experience | '' }
const emptyChannel = (): DraftChannel => ({ platform: 'tiktok', handle: '', url: '', followers: '', views: '' });
const blank = (): Draft => ({
  name: '', email: '', country: guessCountry(), contactMethod: 'email', contactValue: '', channels: [emptyChannel()],
  experience: '', earningsPreference: 'standard', earningsNote: '', questions: '', acceptedRules: false,
});

// A half-filled form survives a refresh or a closed tab, on this device only.
const DRAFT_KEY = 'setcraft.creator.application';
const readDraft = (): Draft => {
  try { const s = localStorage.getItem(DRAFT_KEY); if (s) { const d = { ...blank(), ...JSON.parse(s) } as Draft; if (Array.isArray(d.channels) && d.channels.length) return d; } } catch { /* start blank */ }
  return blank();
};

const profileBase: Partial<Record<PlatformId, string>> = {
  tiktok: 'https://www.tiktok.com/@', instagram: 'https://www.instagram.com/', youtube: 'https://www.youtube.com/@',
  linkedin: 'https://www.linkedin.com/in/', x: 'https://x.com/', reddit: 'https://www.reddit.com/user/',
};
const contactHelp: Record<Exclude<ContactMethod, 'email'>, { label: string; placeholder: string; type: 'tel' | 'text' }> = {
  whatsapp: { label: 'WhatsApp number', placeholder: '+44 7700 900123', type: 'tel' },
  sms: { label: 'Phone number', placeholder: '+44 7700 900123', type: 'tel' },
  instagram: { label: 'Instagram username', placeholder: '@yourname', type: 'text' },
  tiktok: { label: 'TikTok username', placeholder: '@yourname', type: 'text' },
  telegram: { label: 'Telegram username', placeholder: '@yourname', type: 'text' },
};

function check(d: Draft) {
  const e: Record<string, string> = {};
  d.channels.forEach((c, i) => {
    if (!c.handle.trim()) e[`handle${i}`] = 'Add your username or paste your profile link.';
    if (parseCount(c.followers) === null) e[`followers${i}`] = 'Enter a number, like 8500 or 12k.';
    if (parseCount(c.views) === null) e[`views${i}`] = 'Enter a number, like 3000 or 5k. A rough guess is fine.';
  });
  if (!d.experience) e.experience = 'Choose one. New creators are welcome.';
  if (!d.name.trim()) e.name = 'Enter your name.';
  if (!isEmail(d.email)) e.email = 'Enter a full email address, like name@example.com.';
  if (!d.country) e.country = 'Choose your country.';
  if (d.contactMethod !== 'email') {
    const phone = d.contactMethod === 'whatsapp' || d.contactMethod === 'sms';
    if (phone ? !/^\+\d{7,15}$/.test(d.contactValue.replace(/[\s()-]/g, '')) : d.contactValue.trim().length < 2)
      e.contactValue = phone ? 'Enter the number with its country code, starting with +.' : 'Enter your username.';
  }
  if (d.earningsPreference === 'custom' && !d.earningsNote.trim()) e.earningsNote = 'Tell us what you have in mind, or choose to hear our offer.';
  if (!d.acceptedRules) e.acceptedRules = 'Tick this box to apply.';
  return e;
}

type Part = 'post' | 'you' | 'ask';
const parts: { id: Part; title: string; say: string; done: string; keys: RegExp }[] = [
  { id: 'post', title: 'Where you post', say: 'Paste a link, I’ll find your name! 🔎', done: 'Ooh, nice page! 🧡', keys: /^(handle|followers|views|experience)/ },
  { id: 'you', title: 'About you', say: 'And who do I say hi to? 👋', done: 'So nice to meet you! 🤗', keys: /^(name|email|country|contactValue)$/ },
  { id: 'ask', title: 'Earnings and questions', say: 'Go on, ask for what you want 💸', done: 'Got it, I wrote it down ✍️', keys: /^(earningsNote|acceptedRules)$/ },
];

export function Apply() {
  const [d, setD] = useState<Draft>(readDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [part, setPart] = useState<Part | null>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (!sentTo) try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* no draft */ } }, [d, sentTo]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => { setD(x => ({ ...x, [key]: value })); setErrors(({ [key]: _, ...rest }) => rest); };
  const setChannel = (i: number, patch: Partial<DraftChannel>) => {
    setD(x => ({ ...x, channels: x.channels.map((c, j) => j === i ? { ...c, ...patch } : c) }));
    setErrors(e => Object.fromEntries(Object.entries(e).filter(([k]) => !Object.keys(patch).some(p => k === `${p}${i}`))));
  };
  const onHandle = (i: number, text: string) => {
    const link = /[/]|^www\./i.test(text) ? readProfileLink(text) : null;
    setChannel(i, link ? link : { handle: text, url: '' });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = check(d);
    setErrors(found); setFailed(null);
    if (Object.keys(found).length) { requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return; }
    setBusy(true);
    const email = d.email.trim().toLowerCase();
    try {
      await submitApplication({
        ...d, name: d.name.trim(), email, experience: d.experience as Experience,
        contactValue: d.contactMethod === 'email' ? email : d.contactMethod === 'whatsapp' || d.contactMethod === 'sms' ? d.contactValue.replace(/[\s()-]/g, '') : d.contactValue.trim(),
        earningsNote: d.earningsPreference === 'custom' ? d.earningsNote.trim() : '', questions: d.questions.trim(),
        channels: d.channels.map(c => { const handle = c.handle.trim().replace(/^@/, ''); return { platform: c.platform, handle, url: c.url || (profileBase[c.platform] ? profileBase[c.platform] + encodeURIComponent(handle) : ''), followers: parseCount(c.followers)!, avgViews: parseCount(c.views)! }; }),
      });
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      setSentTo(email); window.scrollTo(0, 0);
    } catch (e) { setFailed(message(e)); } finally { setBusy(false); }
  };

  if (sentTo) return <Shell narrow skin actions={<PublicActions join={false} />}><CheckInbox email={sentTo} /></Shell>;
  const help = d.contactMethod === 'email' ? null : contactHelp[d.contactMethod];

  const missing = Object.keys(check(d));
  const finished = parts.filter(p => !missing.some(k => p.keys.test(k)));
  const now = parts.find(p => p.id === part), all = finished.length === parts.length;
  const say = busy ? 'Off it goes! 🚀' : Object.keys(errors).length ? 'Almost! A few bits are missing.' : all ? 'All done. Send it! 🎉' : now ? (finished.includes(now) ? now.done : now.say) : 'Hi, I’m Mochi! Let’s do this together.';

  return <Shell skin actions={<PublicActions join={false} />}><div className="wrap cm-join">
    <aside className="cm-guide" aria-hidden="true">
      <Bubble text={say} />
      <Mochi size={150} mood={busy || all || (now && finished.includes(now)) ? 'cheer' : Object.keys(errors).length ? 'thinking' : 'listening'} followPointer />
      <ol>{parts.map(p => <li key={p.id} className={`${finished.includes(p) ? 'is-done' : ''}${p.id === part ? ' is-now' : ''}`}><i>{finished.includes(p) && <Check size={14} strokeWidth={3.5} />}</i>{p.title}</li>)}</ol>
    </aside>
    <div className="cm-join__main">
    <div className="cp-intro"><h1 className="display">Join as a creator</h1><p className="lede">A couple of minutes, no account needed. Paste your profile link and we’ll fill in what we can.</p></div>
    <form ref={form} className="cp-form" onSubmit={submit} noValidate>
      <section className="cp-card" onFocus={() => setPart('post')}><h2>Where you post</h2>
        {d.channels.map((c, i) => <div key={i} className="cp-channel">
          <div className="cp-row cp-row--handle">
            <Field label="Platform">{p => <select {...p} value={c.platform} onChange={e => setChannel(i, { platform: e.target.value as PlatformId, url: '' })}>{Object.entries(platforms).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}</Field>
            <Field label="Username or profile link" error={errors[`handle${i}`]}>{p => <input {...p} type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@yourname or paste a link" value={c.handle} onChange={e => onHandle(i, e.target.value)} />}</Field>
          </div>
          <div className="cp-row">
            <Field label="Followers" error={errors[`followers${i}`]}>{p => <input {...p} type="text" placeholder="12k" autoComplete="off" value={c.followers} onChange={e => setChannel(i, { followers: e.target.value })} />}</Field>
            <Field label="Usual views per post" error={errors[`views${i}`]}>{p => <input {...p} type="text" placeholder="5k" autoComplete="off" value={c.views} onChange={e => setChannel(i, { views: e.target.value })} />}</Field>
          </div>
          {d.channels.length > 1 && <button type="button" className="cp-link" onClick={() => { setD(x => ({ ...x, channels: x.channels.filter((_, j) => j !== i) })); setErrors({}); }}><Trash2 size={15} />Remove {platforms[c.platform]}</button>}
        </div>)}
        {d.channels.length < 6 && <button type="button" className="btn btn--ghost btn--sm" onClick={() => set('channels', [...d.channels, emptyChannel()])}><Plus size={16} />Add another platform</button>}
        <Choice legend="How long have you promoted products?" value={d.experience} options={Object.entries(experiences) as [Experience, string][]} error={errors.experience} onChange={v => set('experience', v)} />
      </section>

      <section className="cp-card" onFocus={() => setPart('you')}><h2>About you</h2>
        <div className="cp-row">
          <Field label="Name" error={errors.name}>{p => <input {...p} type="text" name="name" autoComplete="name" value={d.name} onChange={e => set('name', e.target.value)} />}</Field>
          <Field label="Email" error={errors.email}>{p => <input {...p} type="email" name="email" autoComplete="email" value={d.email} onChange={e => set('email', e.target.value)} />}</Field>
        </div>
        <Field label="Country" error={errors.country}>{p => <select {...p} name="country" autoComplete="country" value={d.country} onChange={e => set('country', e.target.value)}><option value="">Choose your country</option>{countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>}</Field>
        <Choice legend="Best way to reach you" value={d.contactMethod} options={Object.entries(contactMethods) as [ContactMethod, string][]} onChange={v => { setD(x => ({ ...x, contactMethod: v, contactValue: '' })); setErrors(({ contactValue: _, ...r }) => r); }} />
        {help && <Field label={help.label} error={errors.contactValue}>{p => <input {...p} type={help.type} autoComplete={help.type === 'tel' ? 'tel' : 'off'} autoCapitalize="none" placeholder={help.placeholder} value={d.contactValue} onChange={e => set('contactValue', e.target.value)} />}</Field>}
      </section>

      <section className="cp-card" onFocus={() => setPart('ask')}><h2>Earnings and questions</h2>
        <Choice legend="What would you like to earn?" value={d.earningsPreference} options={[['standard', 'Make me an offer'], ['custom', 'I have a rate in mind']]} onChange={v => set('earningsPreference', v)} />
        {d.earningsPreference === 'custom' && <Field label="Your rate" hint="For example, an amount for each new member or a share of every payment. We’ll reply with a yes or our own offer." error={errors.earningsNote}>{p => <textarea {...p} rows={3} maxLength={600} value={d.earningsNote} onChange={e => set('earningsNote', e.target.value)} />}</Field>}
        <Field label="Questions or requests" optional hint="Ask us anything: payments, the app, what you’re free to post.">{p => <textarea {...p} rows={4} maxLength={1500} value={d.questions} onChange={e => set('questions', e.target.value)} />}</Field>
      </section>

      <div className={`cp-agree${errors.acceptedRules ? ' is-bad' : ''}`}>
        <label><input type="checkbox" checked={d.acceptedRules} aria-invalid={Boolean(errors.acceptedRules)} aria-describedby="agree-d" onChange={e => set('acceptedRules', e.target.checked)} /><span>I’m 18 or older, and I’ll label my SetCraft posts as ads.</span></label>
        {errors.acceptedRules && <p id="agree-d" className="cp-field__error">{errors.acceptedRules}</p>}
      </div>
      <ErrorNote>{failed}</ErrorNote>
      <button className="btn btn--solid cp-submit" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send application'}</button>
      <p className="cp-note">We use these details to review your application and contact you. Read our <a className="textlink" href={site.privacyUrl} target="_blank" rel="noopener">privacy policy</a>.</p>
    </form>
    </div>
  </div></Shell>;
}

function CheckInbox({ email }: { email: string }) {
  const [state, setState] = useState<string | null>(null);
  const resend = async () => { try { await resendVerification(email); setState('Sent again. It can take a minute to arrive.'); } catch (e) { setState(message(e)); } };
  return <section className="cp-done">
    <Mochi size={120} mood="cheer" />
    <h1 className="display">Check your email</h1>
    <p className="lede">We sent a link to <b>{email}</b>. Open it to confirm your address, then we’ll review your application.</p>
    <button className="btn btn--ghost btn--sm" onClick={resend}>Send it again</button>
    <p className="cp-note" role="status">{state}</p>
  </section>;
}

export function Verify() {
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return; started.current = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
    window.history.replaceState(null, '', window.location.pathname);
    if (!token) { setState({ ok: false, text: 'This link is incomplete. Open the full link from your email.' }); return; }
    verifyApplication(token).then(r => setState({ ok: true, text: r.name }), e => setState({ ok: false, text: message(e) }));
  }, []);
  return <Shell narrow actions={<PublicActions join={false} />}><section className="cp-done" aria-live="polite">
    {!state ? <p className="cp-note">Confirming your email…</p> : state.ok
      ? <><Mochi size={120} mood="cheer" /><h1 className="display">You’re in the queue</h1><p className="lede">Thanks, {state.text}. Your email is confirmed. We’ll contact you with our decision and your offer.</p><a className="btn btn--solid" href="/">See what SetCraft does</a></>
      : <><h1 className="display">That link didn’t work</h1><p className="lede">{state.text}</p><a className="btn btn--solid" href="/creator/apply">Go to the application</a></>}
  </section></Shell>;
}
