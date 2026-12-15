import { useEffect, type ReactNode } from 'react';
import { Admin } from './Admin';
import { session } from './api';
import { Apply, Verify } from './Apply';
import { Forgot, Login, SetPassword } from './Auth';
import { CreatorDashboard } from './CreatorDashboard';
import { Landing } from './Landing';
import { Referral } from './Referral';
import type { Role } from './types';
import { Shell } from './ui';
import '../styles/creator.css';

/** Every page under /creator, plus /c/CODE, which is the link creators share. */
export function CreatorPortal() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path.startsWith('/c/')) {
    let code = path.slice(3);
    try { code = decodeURIComponent(code); } catch { /* use it as typed */ }
    return <Titled title="Your SetCraft discount" hidden><Referral code={code.toUpperCase()} /></Titled>;
  }
  switch (path) {
    case '/creator': return <Titled title="SetCraft Creators: fitness creator and influencer program"><Landing /></Titled>;
    case '/creator/apply': return <Titled title="Join as a creator"><Apply /></Titled>;
    case '/creator/verify': return <Titled title="Confirm your email" hidden><Verify /></Titled>;
    case '/creator/login': return <Titled title="Creator login" hidden><Login /></Titled>;
    case '/creator/forgot': return <Titled title="Reset your password" hidden><Forgot /></Titled>;
    case '/creator/set-password': return <Titled title="Choose your password" hidden><SetPassword /></Titled>;
    case '/creator/dashboard': return <Guard role="creator"><Titled title="Creator dashboard" hidden><CreatorDashboard /></Titled></Guard>;
    case '/creator/admin': return <Guard role="admin"><Titled title="Creator admin" hidden><Admin /></Titled></Guard>;
    default: return <Titled title="Page not found" hidden><Shell narrow><section className="cp-done"><h1 className="display">This page doesn’t exist</h1><a className="btn btn--solid" href="/creator">Go to the creator program</a></section></Shell></Titled>;
  }
}

function Titled({ title, hidden, children }: { title: string; hidden?: boolean; children: ReactNode }) {
  useEffect(() => {
    document.title = title.includes('SetCraft') ? title : `${title} | SetCraft`;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = `https://www.setcraft.fit${window.location.pathname}`;
    if (!hidden) return;
    const meta = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' });
    document.head.append(meta);
    return () => meta.remove();
  }, [title, hidden]);
  return children;
}

/** Only decides which page to show. The backend must check the role on every request. */
function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const s = session.get(), ok = s?.role === role;
  useEffect(() => { if (!ok) window.location.replace(!s ? '/creator/login' : s.role === 'admin' ? '/creator/admin' : '/creator/dashboard'); });
  return ok ? children : null;
}
