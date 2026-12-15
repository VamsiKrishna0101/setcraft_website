import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { Label, Lines } from '../ui/Lines';
import { Mochi } from '../mochi/Mochi';
import { MochiToy } from '../mochi/MochiToy';
import type { MochiMood } from '../mochi/Mochi';
import { useInView } from '../../hooks/useInView';

const steps: { when: string; tag: string; title: string; text: string; say: string; mood: MochiMood }[] = [
  { when: 'Today', tag: 'No payment', title: 'Meet your plan', text: 'Answer a few quick questions and Mochi builds your first week. Look around before you decide anything.', say: 'Let’s see your plan! ✨', mood: 'listening' },
  { when: 'Days 1–14', tag: 'Free trial', title: 'Everything unlocked', text: 'Start your free trial and use every feature, from your plan and meals to Mochi, for two full weeks.', say: 'It’s all yours. Go! 💪', mood: 'cheer' },
  { when: 'Day 14', tag: 'Your call', title: 'Stay, or walk away', text: 'Love it? Keep going monthly or yearly. Not for you? Cancel in your App Store settings at least a day before it ends and you pay nothing.', say: 'No pressure. Promise 🤗', mood: 'sleepy' },
];
const included = ['Personal plan by Mochi', 'Mochi AI coach', 'Gym, home or both', 'Set logging & rest timer', 'Body map', 'Muscle readiness', 'Meals, macros & water', 'Progress & PRs', 'Apple Health sync', 'Apple Watch app', 'ChatGPT & Claude via MCP'];

export function Membership() {
  const [at, setAt] = useState(0);
  const [tickle, setTickle] = useState(false);
  const [ref, inView] = useInView<HTMLDivElement>(0.05);
  const journey = useRef<HTMLDivElement>(null);
  const hover = useRef<number | null>(null);
  const atRef = useRef(0);
  // Mochi rides the track with the scroll: scroll down and he walks right, scroll up and he walks back.
  // Hovering a step sends him straight there.
  useEffect(() => {
    const el = journey.current, section = el?.closest('section');
    if (!el || !section || !inView) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cur = Number(el.style.getPropertyValue('--p')) || 0, raf = 0;
    const loop = () => {
      const r = section.getBoundingClientRect(), vh = window.innerHeight;
      const scroll = Math.min(1, Math.max(0, (0.62 * vh - r.top) / (1.15 * vh)));
      const target = hover.current ?? scroll;
      const prev = cur;
      cur += (target - cur) * (reduce ? 1 : 0.1);
      const v = cur - prev;
      el.style.setProperty('--p', cur.toFixed(4));
      el.style.setProperty('--tilt', `${Math.max(-14, Math.min(14, v * 900)).toFixed(1)}deg`);
      el.classList.toggle('is-moving', Math.abs(v) > 0.0012);
      const a = cur < 0.25 ? 0 : cur < 0.75 ? 1 : 2;
      if (a !== atRef.current) { atRef.current = a; setAt(a); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [inView]);
  const step = steps[at];
  const pick = (i: number) => { hover.current = i / 2; };
  return <section id="membership" className="member panel" data-mood="cheer" aria-labelledby="member-title">
    <div className="wrap member__wrap" ref={ref}>
      <Label index="05">Membership</Label>
      <div className="member__head">
        <h2 id="member-title" className="display" data-lines><Lines lines={['Two weeks', <em>on the house.</em>]} /></h2>
        <div className="member__intro" data-reveal>
          <p className="lede">Try every feature free for 14 days. Love it? Stay. Not for you? Cancel before the trial ends and you won’t pay a thing.</p>
          <p className="member__pill"><b>One membership</b> · everything included · monthly or yearly</p>
        </div>
      </div>

      <div className="member__journey" ref={journey} style={{ '--at': at } as React.CSSProperties} onMouseLeave={() => { hover.current = null; }}>
        <div className="member__road" aria-hidden="true">
          <span className="member__line"><i /></span>
          {steps.map((s, i) => <span key={s.when} className={`member__stop${i <= at ? ' is-past' : ''}`} style={{ '--i': i } as React.CSSProperties} />)}
          <div className={`member__rider${at === 2 ? ' is-end' : ''}`} onMouseEnter={() => setTickle(true)} onMouseLeave={() => setTickle(false)}>
            <span className="member__say" key={tickle ? 'tickle' : `s${at}`}>{tickle ? 'Hehe, that tickles! 😆' : step.say}</span>
            <span className="member__lean"><span className="member__hop" key={`h${at}`}>
              <MochiToy onPoke={() => setTickle(true)}><Mochi size={78} mood={tickle ? 'cheer' : step.mood} followPointer /></MochiToy>
            </span></span>
          </div>
        </div>
        <ol className="member__steps">{steps.map((s, i) => <li key={s.when}>
          <button className={i === at ? 'is-on' : ''} aria-pressed={i === at} onClick={() => pick(i)} onMouseEnter={() => pick(i)} onFocus={() => pick(i)}>
            <span className="member__when"><b className="display">{s.when}</b><em>{s.tag}</em></span>
            <strong>{s.title}</strong>
            <span className="member__text">{s.text}</span>
          </button>
        </li>)}</ol>
      </div>

      <div className="member__foot">
        <ul className="member__inc" aria-label="Included in your membership">{included.map(item => <li key={item}><Check size={13} strokeWidth={3} />{item}</li>)}</ul>
        <div className="member__cta">
          <a className="btn btn--solid" href="#download" data-magnetic><span className="btn__dot" />Start my free trial</a>
          <small>Prices are shown in the App Store before you start.</small>
        </div>
      </div>
    </div>
  </section>;
}
