import { useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Mochi } from '../mochi/Mochi';
import { MochiToy } from '../mochi/MochiToy';
import { Lines } from '../ui/Lines';

const fortunes = [
  'Your next PR is closer than you think.',
  'A rest day today is a stronger you tomorrow.',
  'The hardest part of any workout is putting on your shoes. You’ve got this.',
  'Somewhere, a dumbbell is waiting just for you.',
  'Small sets, done often, become big results.',
  'You will drink more water today. Mochi insists.',
  'Leg day is coming. Embrace it.',
  'Progress loves consistency more than perfection.',
  'Your future self says thanks for this workout.',
  'One more rep. Then another. That’s the whole secret.',
  'Good things come to those who log their sets.',
  'Today’s effort is tomorrow’s warm-up.',
];

type Phase = 'idle' | 'shake' | 'open';
const shuffle = <T,>(list: T[]) => [...list].sort(() => Math.random() - 0.5);

function Half({ side }: { side: 'l' | 'r' }) {
  return <svg className={`fortune__half fortune__half--${side}`} viewBox="0 0 120 150" aria-hidden="true">
    <defs>
      <linearGradient id={`fc-${side}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FBD48A" /><stop offset=".55" stopColor="#F2B35A" /><stop offset="1" stopColor="#D98A2E" />
      </linearGradient>
    </defs>
    <g transform={side === 'r' ? 'translate(120 0) scale(-1 1)' : undefined}>
      <path d="M118 22C70 8 14 36 10 86c-3 40 40 58 108 38Z" fill={`url(#fc-${side})`} stroke="#B8721F" strokeWidth="3" strokeLinejoin="round" />
      <path d="M118 124C92 104 86 66 118 22" fill="none" stroke="#C98430" strokeWidth="5" strokeLinecap="round" />
      <path d="M38 52c10-14 30-22 52-24" fill="none" stroke="#FFF1D2" strokeWidth="6" strokeLinecap="round" opacity=".7" />
      <circle cx="44" cy="96" r="2.4" fill="#C98430" opacity=".6" /><circle cx="62" cy="108" r="2" fill="#C98430" opacity=".6" /><circle cx="30" cy="80" r="1.8" fill="#C98430" opacity=".6" />
    </g>
  </svg>;
}

/** Mochi's fortune of the day: tap the cookie, it cracks, a fortune slides out. */
export function Fortune() {
  const deck = useRef(shuffle(fortunes));
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [lucky, setLucky] = useState<number[]>([8, 10, 12]);
  const timer = useRef(0);

  const crack = () => {
    if (phase !== 'idle') return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setLucky(shuffle([5, 6, 8, 10, 12, 15, 20]).slice(0, 3).sort((a, b) => a - b));
    setPhase(reduce ? 'open' : 'shake');
    window.clearTimeout(timer.current);
    if (!reduce) timer.current = window.setTimeout(() => setPhase('open'), 520);
  };
  const another = () => {
    let next = index + 1;
    if (next >= deck.current.length) { deck.current = shuffle(fortunes); next = 0; }
    setIndex(next);
    setPhase('idle');
  };

  const open = phase === 'open';
  const say = open ? 'Ooh, that’s a good one! ✨' : phase === 'shake' ? 'Here it comes…' : 'Psst… crack it open 🥠';

  return <section id="fortune" className="fortune panel t-coral" data-mood="hide" aria-labelledby="fortune-title">
    <div className="wrap fortune__inner">
      <span className="fortune__eyebrow">Fortune of the day</span>
      <h2 id="fortune-title" className="display" data-lines><Lines lines={['Crack open', <em>Mochi’s fortune.</em>]} /></h2>

      <div className="fortune__stage">
        <div className="fortune__mochi">
          <p className="fortune__say" aria-live="polite"><b key={phase}>{say}</b></p>
          <MochiToy><Mochi size={130} mood={open ? 'cheer' : phase === 'shake' ? 'thinking' : 'listening'} followPointer label="Mochi" /></MochiToy>
        </div>

        <button className={`fortune__cookie is-${phase}`} onClick={crack} disabled={open} aria-label={open ? 'Fortune cookie, cracked open' : 'Crack the fortune cookie'}>
          <span className="fortune__crumbs" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--a': `${-80 + i * 20}deg` } as React.CSSProperties} />)}</span>
          <Half side="l" />
          <Half side="r" />
          {!open && <span className="fortune__tap">Tap to crack</span>}
        </button>
      </div>

      <div className={`fortune__slip${open ? ' is-open' : ''}`} aria-live="polite">
        {open && <>
          <p className="fortune__text">“{deck.current[index]}”</p>
          <p className="fortune__lucky">Lucky reps: {lucky.join(' · ')}</p>
        </>}
      </div>
      <button className={`fortune__again${open ? ' is-on' : ''}`} onClick={another} tabIndex={open ? 0 : -1} aria-hidden={!open}><RotateCcw size={16} strokeWidth={2.4} />Crack another</button>
    </div>
  </section>;
}
