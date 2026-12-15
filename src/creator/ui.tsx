import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { Mochi } from '../components/mochi/Mochi';
import { isDemo, session } from './api';

export const message = (e: unknown) => e instanceof Error ? e.message : 'Something went wrong. Try again.';

/** Page frame for every creator page: a plain white capsule with Mochi peeking over the top. */
export function Shell({ actions, links, children, narrow, skin }: {
  actions?: ReactNode;
  /** Jumps to parts of the same page. Hidden on phones. */ links?: readonly (readonly [href: string, label: string])[];
  children: ReactNode; narrow?: boolean;
  /** Peach page with soft, squishy cards, fields and buttons. */ skin?: boolean;
}) {
  const [happy, setHappy] = useState(false);
  const onButton = (target: EventTarget) => Boolean((target as Element).closest?.('.cp-top__actions .btn, .cp-top__links a'));
  return <div className={skin ? 'cp cp--mochi' : 'cp'}>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="header cp-top" onPointerOver={e => setHappy(onButton(e.target))} onPointerLeave={() => setHappy(false)} onFocus={e => setHappy(onButton(e.target))} onBlur={() => setHappy(false)}>
      <div className="cp-top__pill">
        <div className={`cm-pal${happy ? ' is-happy' : ''}`} aria-hidden="true"><Mochi size={84} mood={happy ? 'cheer' : 'listening'} followPointer /></div>
        <div className="cp-top__bar">
          <a className="brand" href="/" aria-label="SetCraft home"><img src="/assets/setcraft-logo-small.png" alt="" width="36" height="36" /><span className="cp-top__name">SetCraft</span></a>
          <a className="cp-top__tag" href="/creator">Creators</a>
          {links && <nav className="cp-top__links" aria-label="On this page">{links.map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>}
          <div className="cp-top__actions">{actions}</div>
          <span className="cm-hands" aria-hidden="true" />
        </div>
      </div>
    </header>
    <main id="main" className={narrow ? 'wrap cp-main cp-main--narrow' : 'cp-main'}>{children}</main>
    {isDemo && <p className="cp-demo">Demo with sample data. Nothing here is real.</p>}
  </div>;
}

/** Visitors see Log in and Join. Someone already signed in sees their dashboard. */
export function PublicActions({ join = true }: { join?: boolean }) {
  const s = session.get();
  return <>
    {s ? <a className="btn btn--ghost btn--sm" href={s.role === 'admin' ? '/creator/admin' : '/creator/dashboard'}>My dashboard</a>
      : <a className="btn btn--ghost btn--sm" href="/creator/login">Log in</a>}
    {join && !s && <a className="btn btn--solid btn--sm" href="/creator/apply">Join</a>}
  </>;
}

/** Label, control, hint and error, wired together for screen readers. */
export function Field({ label, hint, error, optional, children }: {
  label: string; hint?: ReactNode; error?: string | null; optional?: boolean;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode;
}) {
  const id = useId();
  return <div className={`cp-field${error ? ' is-bad' : ''}`}>
    <label htmlFor={id}>{label}{optional && <span> (optional)</span>}</label>
    {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error || hint ? `${id}-d` : undefined })}
    {(error || hint) && <p id={`${id}-d`} className={error ? 'cp-field__error' : 'cp-field__hint'}>{error || hint}</p>}
  </div>;
}

/** One choice from a few, as tappable chips (real radio buttons underneath). */
export function Choice<T extends string>({ legend, value, options, onChange, hideLegend, error }: {
  error?: string; legend: string; value: T | ''; options: readonly (readonly [T, ReactNode])[]; onChange: (v: T) => void; hideLegend?: boolean;
}) {
  const name = useId();
  return <fieldset className={`cp-choice${error ? ' is-bad' : ''}`}>
    <legend className={hideLegend ? 'sr-only' : undefined}>{legend}</legend>
    <div>{options.map(([v, text]) => <label key={v}><input type="radio" name={name} checked={value === v} aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-d` : undefined} onChange={() => onChange(v)} /><span>{text}</span></label>)}</div>
    {error && <p id={`${name}-d`} className="cp-field__error">{error}</p>}
  </fieldset>;
}

export function CopyButton({ text, label = 'Copy', className = 'btn btn--ghost btn--sm' }: { text: string; label?: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
  useEffect(() => { if (state === 'idle') return; const t = setTimeout(() => setState('idle'), 2000); return () => clearTimeout(t); }, [state]);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setState('done'); } catch { setState('failed'); } };
  return <button type="button" className={className} onClick={copy} aria-live="polite">
    {state === 'done' ? <Check size={16} /> : <Copy size={16} />}{state === 'done' ? 'Copied' : state === 'failed' ? 'Select and copy' : label}
  </button>;
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  return <dialog ref={ref} className="cp-dialog" aria-labelledby={id} onCancel={e => { e.preventDefault(); onClose(); }}>
    <div className="cp-dialog__head"><h2 id={id}>{title}</h2><button type="button" className="cp-icon" aria-label="Close" onClick={onClose}><X size={20} /></button></div>
    {children}
  </dialog>;
}

export function Pill({ tone = 'wait', children }: { tone?: 'ok' | 'wait' | 'bad'; children: ReactNode }) {
  return <span className={`cp-pill cp-pill--${tone}`}>{children}</span>;
}
export function ErrorNote({ children }: { children: ReactNode }) { return children ? <p className="cp-error" role="alert">{children}</p> : null; }

/** Loads once on mount and again on reload(). Signs out when the session has expired. */
export function useLoad<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);
  const reload = async () => {
    const run = ++latest.current;
    setLoading(true); setError(null);
    try { const d = await loader(); if (run === latest.current) setData(d); }
    catch (e) {
      if ((e as { status?: number }).status === 401) { signOut(); return; }
      if (run === latest.current) setError(message(e));
    } finally { if (run === latest.current) setLoading(false); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void reload(); }, []);
  return { data, setData, error, loading, reload };
}
export const signOut = () => { session.clear(); window.location.assign('/creator/login'); };

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: readonly (readonly [T, ReactNode])[] }) {
  return <nav className="cp-tabs" aria-label="Dashboard sections">{items.map(([v, text]) =>
    <button key={v} type="button" aria-current={v === value ? 'page' : undefined} onClick={() => onChange(v)}>{text}</button>)}</nav>;
}
/** Keeps the open tab in the address, so refresh and the back button work. */
export function useTab<T extends string>(tabs: readonly T[]) {
  const read = () => { const h = window.location.hash.slice(1) as T; return tabs.includes(h) ? h : tabs[0]; };
  const [tab, setTab] = useState<T>(read);
  useEffect(() => { const f = () => setTab(read()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); });
  return [tab, (t: T) => { window.location.hash = t; }] as const;
}

/** What Mochi says. Decoration only: the same information is always in the page itself. */
export function Bubble({ text }: { text: string }) {
  return <p className="cm-say" aria-hidden="true"><span key={text}>{text}</span></p>;
}
