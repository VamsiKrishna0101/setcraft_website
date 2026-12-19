import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Mochi } from '../components/mochi/Mochi';
import { forgotPassword, GOOGLE_CLIENT_ID, isDemo, login, loginWithCode, loginWithGoogle, sendLoginCode, session, setPasswordWithToken, type Session } from './api';
import { isEmail } from './format';
import { Bubble, ErrorNote, Field, message, PublicActions, Shell } from './ui';

export const MIN_PASSWORD = 10;
export const passwordError = (p: string) => p.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters.` : null;

function enter(result: { token: string; role?: Session['role'] }) {
  const role = result.role ?? 'creator';
  if (!session.set({ token: result.token, role })) throw new Error('Your browser is blocking storage for this site. Allow it, then log in again.');
  window.location.assign(role === 'admin' ? '/creator/admin' : '/creator/dashboard');
}

interface GoogleId {
  initialize(o: { client_id: string; callback: (r: { credential: string }) => void }): void;
  renderButton(el: HTMLElement, o: Record<string, string | number>): void;
}
const googleId = () => (window as unknown as { google?: { accounts: { id: GoogleId } } }).google?.accounts.id;

/** Google draws the real button itself, from its own script. It is only for people we have already accepted. */
function GoogleSignIn({ onCredential, onMissing }: { onCredential: (credential: string) => void; onMissing: () => void }) {
  const box = useRef<HTMLDivElement>(null), latest = useRef(onCredential);
  latest.current = onCredential;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || isDemo) return;
    const draw = () => {
      const id = googleId(), el = box.current;
      if (!id || !el) return;
      id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: r => latest.current(r.credential) });
      el.replaceChildren();
      id.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', width: Math.min(400, el.clientWidth) });
    };
    if (googleId()) { draw(); return; }
    const script = Object.assign(document.createElement('script'), { src: 'https://accounts.google.com/gsi/client', async: true });
    script.addEventListener('load', draw);
    script.addEventListener('error', () => setFailed(true));
    document.head.append(script);
    return () => script.removeEventListener('load', draw);
  }, []);
  // While developing without a client ID, a stand-in shows where the button goes. Visitors never get a button that can't work.
  const standIn = isDemo || (import.meta.env.DEV && !GOOGLE_CLIENT_ID);
  if (!GOOGLE_CLIENT_ID && !standIn) return null;
  return <div className="cm-google">
    <p><span>or</span></p>
    {standIn ? <button type="button" className="cm-google__demo" onClick={() => isDemo ? onCredential('demo') : onMissing()}>Sign in with Google</button> : failed ? <p className="cp-note">Google sign-in didn’t load. Use your password instead.</p> : <div ref={box} className="cm-google__box" />}
  </div>;
}

export function Login() {
  // Creators log in with their SetCraft app account: its password, or a code by email
  // for people who use Apple or Google sign-in in the app.
  const [mode, setMode] = useState<'password' | 'code'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState<'email' | 'password' | null>(null);
  const hiding = focus === 'password' && !busy;
  const say = busy ? 'Opening the door… 🚪' : hiding ? 'I’m not looking! 🙈' : error ? 'Hmm, let’s try that again.'
    : codeSentTo ? 'Check your inbox! 📬' : focus === 'email' ? 'Ooh, who is it? 👀' : 'You’re back! 🧡';
  const go = async (e: string, p: string) => {
    setBusy(true); setError(null);
    try { enter(await login(e, p)); } catch (x) { setError(message(x)); setBusy(false); }
  };
  const google = async (credential: string) => {
    setBusy(true); setError(null);
    try { enter(await loginWithGoogle(credential)); } catch (x) { setError(message(x)); setBusy(false); }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isEmail(email) || !password) { setError('Enter your email and password.'); return; }
    void go(email.trim().toLowerCase(), password);
  };
  const sendCode = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!isEmail(email)) { setError('Enter the email of your SetCraft account.'); return; }
    setBusy(true); setError(null);
    try { await sendLoginCode(email.trim().toLowerCase()); setCodeSentTo(email.trim().toLowerCase()); setCode(''); }
    catch (x) { setError(message(x)); } finally { setBusy(false); }
  };
  const submitCode = async (event: FormEvent) => {
    event.preventDefault();
    if (!codeSentTo || !/^\d{6}$/.test(code)) { setError('Enter the 6-digit code from the email.'); return; }
    setBusy(true); setError(null);
    try { enter(await loginWithCode(codeSentTo, code)); } catch (x) { setError(message(x)); setBusy(false); }
  };
  const switchTo = (next: 'password' | 'code') => { setMode(next); setError(null); setCodeSentTo(null); setCode(''); };
  return <Shell narrow skin actions={<a className="btn btn--solid btn--sm" href="/creator/apply">Join</a>}>
    <section className="cp-auth cm-login">
      <h1 className="display">Welcome back</h1>
      <div className="cm-peek" aria-hidden="true">
        <Bubble text={say} />
        {/* While an email is typed, the eyes follow along the line. */}
        <div className={`cm-peek__mochi${hiding ? ' is-hiding' : ''}`} style={focus === 'email' ? { '--gx': `${Math.min(6, email.length * .5 - 6)}px`, '--gy': '6px' } as CSSProperties : undefined}>
          <Mochi size={168} mood={busy ? 'cheer' : error && !focus ? 'thinking' : 'listening'} />
          <svg viewBox="0 0 200 200" width="168" height="168"><g className="cm-paw"><ellipse cx="52" cy="176" rx="18" ry="13" /></g><g className="cm-paw cm-paw--right"><ellipse cx="148" cy="176" rx="18" ry="13" /></g></svg>
        </div>
      </div>
      <div className="cp-card cm-login__card">
        <p className="cp-note cm-login__hint">Use the same account as the SetCraft app.</p>
        <div className="cm-mode" role="tablist" aria-label="How to log in">
          <button type="button" role="tab" aria-selected={mode === 'password'} onClick={() => switchTo('password')}>App password</button>
          <button type="button" role="tab" aria-selected={mode === 'code'} onClick={() => switchTo('code')}>Email me a code</button>
        </div>
        {mode === 'password' ? <form className="cm-login__form" onSubmit={submit} noValidate>
          <Field label="Email">{p => <input {...p} type="email" autoComplete="username" value={email} onFocus={() => setFocus('email')} onBlur={() => setFocus(null)} onChange={e => { setEmail(e.target.value); setError(null); }} />}</Field>
          <Field label="Password">{p => <input {...p} type="password" autoComplete="current-password" value={password} onFocus={() => setFocus('password')} onBlur={() => setFocus(null)} onChange={e => { setPassword(e.target.value); setError(null); }} />}</Field>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn--solid" type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
          <GoogleSignIn onCredential={google} onMissing={() => setError('Google sign-in needs a client ID. Add VITE_GOOGLE_CLIENT_ID to .env.local (steps are in .env.example), then restart.')} />
          <button type="button" className="cp-link" onClick={() => switchTo('code')}>Forgot it, or use Apple/Google in the app? Get a code</button>
        </form>
        : !codeSentTo ? <form className="cm-login__form" onSubmit={sendCode} noValidate>
          <Field label="Email" hint="We’ll email you a 6-digit code. It works for 10 minutes.">{p => <input {...p} type="email" autoComplete="username" value={email} onFocus={() => setFocus('email')} onBlur={() => setFocus(null)} onChange={e => { setEmail(e.target.value); setError(null); }} />}</Field>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn--solid" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send me a code'}</button>
        </form>
        : <form className="cm-login__form" onSubmit={submitCode} noValidate>
          <p className="cm-sent" role="status">If <b>{codeSentTo}</b> belongs to a SetCraft creator, a code is on its way.</p>
          <Field label="6-digit code">{p => <input {...p} className="cm-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(null); }} />}</Field>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn--solid" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Log in'}</button>
          <div className="cm-login__row">
            <button type="button" className="cp-link" onClick={() => { setCodeSentTo(null); setError(null); }}>Use another email</button>
            <button type="button" className="cp-link" disabled={busy} onClick={() => void sendCode()}>Send a new code</button>
          </div>
        </form>}
      </div>
      {isDemo ? <div className="cp-demo-login"><button className="btn btn--ghost btn--sm" onClick={() => go('admin@demo.test', 'demo')}>Demo: super admin</button><button className="btn btn--ghost btn--sm" onClick={() => go('maya@demo.test', 'demo')}>Demo: creator</button></div>
        : <p className="cp-note">New here? <a className="textlink" href="/creator/apply">Apply to join</a>. Once we accept you, you log in with your SetCraft app account.</p>}
    </section>
  </Shell>;
}

export function Forgot() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isEmail(email)) { setError('Enter a full email address.'); return; }
    setBusy(true); setError(null);
    try { await forgotPassword(email.trim().toLowerCase()); setSent(true); } catch (e) { setError(message(e)); } finally { setBusy(false); }
  };
  return <Shell narrow actions={<PublicActions join={false} />}><section className="cp-auth">
    <h1 className="display">Reset your password</h1>
    {sent ? <p className="lede" role="status">If {email.trim()} has a creator account, a reset link is on its way.</p>
      : <form className="cp-card" onSubmit={submit} noValidate>
        <Field label="Email" error={error}>{p => <input {...p} type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} />}</Field>
        <button className="btn btn--solid" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
      </form>}
    <a className="cp-link" href="/creator/login">Back to log in</a>
  </section></Shell>;
}

/** Opened from an invite or a reset link. The token sits after the #, so it never reaches server logs. */
export function SetPassword() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const bad = passwordError(password); setError(bad); setFailed(null); if (bad) return;
    setBusy(true);
    try { enter(await setPasswordWithToken(token, password)); } catch (e) { setFailed(message(e)); setBusy(false); }
  };
  return <Shell narrow actions={<PublicActions join={false} />}><section className="cp-auth">
    <h1 className="display">Choose your password</h1>
    {!token ? <p className="lede">This link is incomplete. Open the full link from your message.</p> : <form className="cp-card" onSubmit={submit} noValidate>
      <Field label="New password" error={error} hint={`At least ${MIN_PASSWORD} characters.`}>{p => <input {...p} type={show ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={e => { setPassword(e.target.value); setError(null); }} />}</Field>
      <label className="cp-check"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} />Show password</label>
      <ErrorNote>{failed}</ErrorNote>
      <button className="btn btn--solid" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save and open my dashboard'}</button>
    </form>}
  </section></Shell>;
}
