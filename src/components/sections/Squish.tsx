import { useEffect, useRef, useState } from 'react';
import { Mochi } from '../mochi/Mochi';
import type { MochiMood } from '../mochi/Mochi';
import { MochiToy } from '../mochi/MochiToy';
import { Lines } from '../ui/Lines';

/** What Mochi says as the squishes add up. Each line holds until the next milestone. */
const milestones: { at: number; text: string; mood: MochiMood }[] = [
  { at: 0, text: 'Go on. I don’t bite.', mood: 'listening' },
  { at: 1, text: 'Hehe! Again?', mood: 'cheer' },
  { at: 5, text: 'That’s a warm-up set.', mood: 'listening' },
  { at: 10, text: 'Ten reps! That’s a proper set 💪', mood: 'cheer' },
  { at: 15, text: 'Rest 60 seconds. Or don’t, I’m not your… oh wait.', mood: 'thinking' },
  { at: 20, text: 'Okay, rep PR!', mood: 'cheer' },
  { at: 30, text: 'You’re squishing for gains now.', mood: 'listening' },
  { at: 50, text: 'Fifty?! Save some energy for leg day 😤', mood: 'thinking' },
  { at: 75, text: 'My cheeks are getting a workout.', mood: 'sleepy' },
  { at: 100, text: 'A hundred. You’re officially my favourite 🧡', mood: 'cheer' },
];
const goals = [10, 20, 30, 50, 75, 100];
const KEY = 'setcraft-squish-best';

export function Squish() {
  const [count, setCount] = useState(0);
  const [best, setBest] = useState(0);
  const [pop, setPop] = useState(false);
  const [plus, setPlus] = useState<number[]>([]);
  const popTimer = useRef(0);
  const id = useRef(0);

  useEffect(() => {
    try { setBest(Number(localStorage.getItem(KEY)) || 0); } catch { /* storage unavailable */ }
    return () => window.clearTimeout(popTimer.current);
  }, []);

  const squish = () => {
    const next = count + 1;
    setCount(next);
    if (next > best) {
      setBest(next);
      try { localStorage.setItem(KEY, String(next)); } catch { /* storage unavailable */ }
    }
    setPop(true);
    window.clearTimeout(popTimer.current);
    popTimer.current = window.setTimeout(() => setPop(false), 700);
    const key = ++id.current;
    setPlus(list => [...list.slice(-5), key]);
    window.setTimeout(() => setPlus(list => list.filter(k => k !== key)), 900);
  };

  const line = [...milestones].reverse().find(m => count >= m.at) ?? milestones[0];
  const isMilestone = milestones.some(m => m.at === count && count > 0);
  const goal = goals.find(g => g > count) ?? count;
  const prev = [...goals].reverse().find(g => g <= count) ?? 0;
  const progress = goal === prev ? 1 : (count - prev) / (goal - prev);
  const mood: MochiMood = pop ? 'cheer' : line.mood;

  return <section className="squish panel t-coral" data-mood="hide" aria-labelledby="squish-title">
    <div className="wrap squish__inner">
      <span className="squish__eyebrow">Break time</span>
      <h2 id="squish-title" className="display" data-lines><Lines lines={['Go on, give Mochi', <em>a squish.</em>]} /></h2>

      <div className={`squish__stage${isMilestone ? ' is-milestone' : ''}`}>
        <p className="squish__say" aria-live="polite"><span>Mochi</span><b key={line.at}>{line.text}</b></p>
        <div className="squish__toy">
          {plus.map(k => <span key={k} className="squish__plus" aria-hidden="true">+1</span>)}
          {isMilestone && <span key={`burst${count}`} className="squish__burst" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--a': `${i * 36}deg` } as React.CSSProperties} />)}</span>}
          <MochiToy onPoke={squish}><Mochi size={240} mood={mood} talking={!pop && mood === 'listening'} followPointer label="Mochi. Tap or squish to count a rep." /></MochiToy>
        </div>
        <p className="squish__hint">Tap, press or drag Mochi</p>
      </div>

      <div className="squish__meter">
        <div className="squish__count"><b>{count}</b><span>{count === 1 ? 'squish' : 'squishes'}</span></div>
        <div className="squish__bar" role="progressbar" aria-label="Progress to the next milestone" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={count}>
          <i style={{ width: `${Math.min(100, progress * 100)}%` }} />
        </div>
        <div className="squish__meta"><span>Next: {goal} {goal === count ? '🏆' : ''}</span><span>Your best: {best}</span></div>
      </div>
    </div>
  </section>;
}
