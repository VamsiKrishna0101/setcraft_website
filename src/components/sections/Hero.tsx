import { useEffect, useRef, useState } from 'react';
import { Mochi } from '../mochi/Mochi';
import { MochiToy } from '../mochi/MochiToy';
import { Phone } from '../ui/Phone';
import { languages } from '../../data/content';

export function Hero() {
  const [index, setIndex] = useState(0);
  const [poked, setPoked] = useState(false);
  const timer = useRef(0);
  const perch = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setIndex(i => (i + 1) % languages.length), 3200);
    return () => { window.clearInterval(id); window.clearTimeout(timer.current); };
  }, []);
  // The perch can start below the fold (phones, and shorter desktop windows). Mochi waits at the
  // bottom-right of the screen and travels down with the page until it lands on its perch, then speaks.
  useEffect(() => {
    const el = perch.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let lift = 0, frame = 0;
    const update = () => {
      frame = 0;
      const natural = el.getBoundingClientRect().bottom - lift;
      lift = Math.min(0, window.innerHeight - 14 - natural);
      el.style.transform = lift ? `translateY(${lift.toFixed(1)}px)` : '';
      el.classList.toggle('is-lifted', lift < -6);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    // Fonts, images and the intro animation all move the perch after first paint, so measure
    // again whenever the hero changes size, once fonts are ready, and as the intro settles.
    const observer = new ResizeObserver(schedule);
    const hero = el.closest('.hero');
    if (hero) observer.observe(hero);
    observer.observe(el);
    document.fonts?.ready.then(schedule);
    window.addEventListener('load', schedule);
    const timers = [300, 900, 1800, 3200].map(ms => window.setTimeout(schedule, ms));
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); timers.forEach(clearTimeout); window.removeEventListener('load', schedule); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); };
  }, []);
  const poke = () => {
    setPoked(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPoked(false), 1700);
  };
  const language = languages[index];
  return <section className="hero" data-mood="hide" aria-labelledby="hero-title">
    <div className="wrap hero__inner">
      <p className="hero__top" data-hero>
        <span>Training, nutrition, progress</span>
        <span>Coached by Mochi</span>
      </p>
      <h1 id="hero-title" className="display hero__title">
        <span className="ln"><span className="ln__i">Every set.</span></span>
        <span className="hero__l2">
          <span className="ln"><span className="ln__i">A step</span></span>{' '}
          <span className="ln"><span className="ln__i"><em>forward.</em></span></span>
        </span>
      </h1>
      <div className="hero__base">
        <div className="hero__copy">
          <p className="lede" data-hero>SetCraft plans your training, shows which muscles you actually worked, and keeps an eye on what you eat. Mochi, the small coral one, keeps you company while you do it.</p>
          <div className="hero__actions" data-hero>
            <a className="btn btn--solid" href="#download" data-magnetic><span className="btn__dot" />Get SetCraft</a>
            <a className="textlink" href="#mochi">Meet Mochi</a>
          </div>
        </div>
        <div className="hero__device"><Phone screen="today" className="hero__phone" priority /></div>
        <div className="hero__perch" ref={perch}>
          <p className="say" aria-live="polite">
            <span className="say__lang">{poked ? 'Mochi' : language.name}</span>
            <span key={poked ? 'poke' : language.code} className="say__text">{poked ? 'Hey! That tickles' : language.line}</span>
          </p>
          <div className="hero__mochi">
            <MochiToy onPoke={poke}><Mochi size={190} mood={poked ? 'cheer' : 'listening'} talking={!poked} followPointer label="Mochi, the SetCraft AI coach" /></MochiToy>
          </div>
          <span className="hero__hint display" aria-hidden="true"><em>pick me up</em></span>
        </div>
      </div>
    </div>
  </section>;
}
