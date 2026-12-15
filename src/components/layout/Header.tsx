import { useEffect, useState } from 'react';
import { ArrowUpRight, CircleHelp, Crown, Languages, Menu, Smile, Sparkles, Users, X } from 'lucide-react';
import { Brand } from '../ui/Brand';
import { Mochi } from '../mochi/Mochi';
import { navigation, site } from '../../config/site';

const icons: Record<string, typeof Sparkles> = { '#mochi': Smile, '#features': Sparkles, '#languages': Languages, '#membership': Crown, '#faq': CircleHelp, '/creator': Users };

export function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [open]);
  return <header className={`header${scrolled || open ? ' header--solid' : ''}`}>
    <div className="wrap header__bar">
      <Brand />
      <nav className="header__nav" aria-label="Main navigation">{/* Creators get their own button next to "Get the app". */ navigation.filter(link => link.href !== '/creator').map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</nav>
      <a className="btn btn--sm header__creator" href="/creator">Become a creator</a>
      <a className="btn btn--solid btn--sm header__cta" href="#download"><span className="btn__dot" />Get the app</a>
      <button className="header__menu" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
    </div>
    <nav id="mobile-nav" className="mobile-nav" hidden={!open} aria-label="Mobile navigation">
      <div className="mobile-nav__hello" aria-hidden="true">
        <Mochi size={60} mood="cheer" />
        <p className="mobile-nav__say"><span>Mochi</span>Where are we headed? 👀</p>
      </div>
      <div className="mobile-nav__links">
        {navigation.map((link, i) => {
          const Icon = icons[link.href] ?? Sparkles;
          return <a key={link.href} href={link.href} style={{ animationDelay: `${0.05 + i * 0.04}s` }} onClick={() => setOpen(false)}><i className="mobile-nav__ic"><Icon size={16} strokeWidth={2.4} /></i>{link.href === '/creator' ? 'For creators' : link.label}</a>;
        })}
      </div>
      <a className="mobile-nav__insta" href={site.instagramUrl} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>📸 Follow Mochi on Instagram <b>@setcraft.fit</b></a>
      <a className="mobile-nav__cta" href="#download" onClick={() => setOpen(false)}><span className="mobile-nav__dot" />Get the app<ArrowUpRight size={18} strokeWidth={2.4} /></a>
    </nav>
  </header>;
}
