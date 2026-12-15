import { useEffect, useRef, useState } from 'react';
import { Mochi } from '../mochi/Mochi';
import { MochiToy } from '../mochi/MochiToy';
import { Label, Lines } from '../ui/Lines';
import { languages } from '../../data/content';
import { useInView } from '../../hooks/useInView';

export function Languages() {
  const [active, setActive] = useState(0);
  const [touched, setTouched] = useState(false);
  const [hop, setHop] = useState(0);
  const [going, setGoing] = useState(false);
  const goTimer = useRef(0);
  const [ref, inView] = useInView<HTMLDivElement>(0.3);
  useEffect(() => {
    if (touched || !inView || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => { setActive(i => (i + 1) % languages.length); setHop(h => h + 1); }, 2800);
    return () => window.clearInterval(timer);
  }, [touched, inView]);
  useEffect(() => () => window.clearTimeout(goTimer.current), []);
  const pick = (i: number) => { setTouched(true); setActive(i); setHop(h => h + 1); setGoing(false); };
  const step = (d: number) => pick((active + d + languages.length) % languages.length);
  // The button in Mochi's bubble really starts things: Mochi cheers, then takes you to the download.
  const go = () => {
    setTouched(true); setGoing(true); setHop(h => h + 1);
    window.clearTimeout(goTimer.current);
    goTimer.current = window.setTimeout(() => { document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' }); setGoing(false); }, 900);
  };
  const language = languages[active];
  return <section id="languages" className="langs panel t-ink" data-mood="hide" aria-labelledby="langs-title">
    <div className="wrap langs__wrap" ref={ref}>
      <div className="langs__left">
        <Label index="03">Languages</Label>
        <h2 id="langs-title" className="display" data-lines><Lines lines={['Ten languages.', <>One <em>Mochi.</em></>]} /></h2>
        <p className="lede" data-reveal>Pick your language when you start and the whole app follows, Mochi included, right down to the button that starts your first week. Tap one to hear it.</p>
        <div className="langs__list" role="group" aria-label="Choose a language"
          onKeyDown={e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); (e.currentTarget.children[(active + (e.key === 'ArrowRight' ? 1 : -1) + languages.length) % languages.length] as HTMLElement)?.focus(); } }}>
          {languages.map((l, i) => <button key={l.code} type="button" className={i === active ? 'is-on' : ''} aria-pressed={i === active} onClick={() => pick(i)}><i>{l.code}</i>{l.name}</button>)}
        </div>
      </div>
      <div className="langs__chat">
        <div className="langs__bubble" key={language.code} aria-live="polite">
          <span className="langs__name">{String(active + 1).padStart(2, '0')} · {language.name}</span>
          <p className="display" lang={language.code === 'GSW' ? 'gsw' : language.code.toLowerCase()}><em>“{language.line}”</em></p>
          <div className="langs__actions">
            <button type="button" className={`langs__btn${going ? ' is-going' : ''}`} onClick={go}>{going ? '✓' : language.cta}<span aria-hidden="true"> →</span></button>
            <span className="langs__arrows">
              <button type="button" onClick={() => step(-1)} aria-label="Previous language">‹</button>
              <button type="button" onClick={() => step(1)} aria-label="Next language">›</button>
            </span>
          </div>
        </div>
        <div className="langs__mochi">
          <MochiToy onPoke={() => step(1)}>
            <span className={`langs__hop${going ? ' is-going' : ''}`} key={hop}><Mochi size={210} mood={going ? 'cheer' : hop % 2 ? 'cheer' : 'listening'} talking followPointer /></span>
          </MochiToy>
          <span className="langs__waves" key={`w${hop}`} aria-hidden="true"><i /><i /><i /></span>
          <span className="langs__hint" aria-hidden="true">Poke me 👆</span>
        </div>
      </div>
    </div>
  </section>;
}
