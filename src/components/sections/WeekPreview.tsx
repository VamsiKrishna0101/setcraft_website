import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Watch } from 'lucide-react';
import { Mochi } from '../mochi/Mochi';
import type { MochiMood } from '../mochi/Mochi';
import { Lines } from '../ui/Lines';
import { site } from '../../config/site';
import { bodyHit } from './bodyHit';
import { ExerciseScreen } from './ExerciseScreen';

type Goal = 'muscle' | 'strength' | 'fat' | 'fit';
type Place = 'gym' | 'home' | 'both';
type Group = 'chest' | 'shoulders' | 'arms' | 'core' | 'quads' | 'calves' | 'back' | 'glutes' | 'hamstrings';

const goals: { id: Goal; label: string; emoji: string; hint: string }[] = [
  { id: 'muscle', label: 'Build muscle', emoji: '💪', hint: 'Get bigger and more defined' },
  { id: 'strength', label: 'Get stronger', emoji: '🏋️', hint: 'Lift heavier, week by week' },
  { id: 'fat', label: 'Lose fat', emoji: '🔥', hint: 'Lean out, keep your muscle' },
  { id: 'fit', label: 'Feel fitter', emoji: '😊', hint: 'More energy, every day' },
];
const places: { id: Place; label: string; tag: string; emoji: string; hint: string }[] = [
  { id: 'gym', label: 'Gym', tag: '🏋️ Gym', emoji: '🏋️', hint: 'Full equipment' },
  { id: 'home', label: 'Home', tag: '🏠 Home', emoji: '🏠', hint: 'Dumbbells or just you' },
  { id: 'both', label: 'A bit of both', tag: '🔀 Mixed', emoji: '🔀', hint: 'Mix it up each week' },
];
const dayHints: Record<number, string> = { 2: 'Easy start', 3: 'Most popular', 4: 'Steady gains', 5: 'All in' };
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const slots: Record<number, number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5] };
const splits: Record<number, string[]> = { 2: ['Full body', 'Full body'], 3: ['Full body', 'Full body', 'Full body'], 4: ['Upper', 'Lower', 'Upper', 'Lower'], 5: ['Push', 'Pull', 'Legs', 'Upper', 'Lower'] };
const works: Record<string, Group[]> = {
  'Full body': ['chest', 'back', 'quads', 'shoulders', 'core'], Upper: ['chest', 'back', 'shoulders', 'arms'], Lower: ['quads', 'hamstrings', 'glutes', 'calves', 'core'],
  Push: ['chest', 'shoulders', 'arms'], Pull: ['back', 'arms'], Legs: ['quads', 'hamstrings', 'glutes', 'calves'],
};
const plain: Record<Goal, { sets: number; reps: string; rest: string; mins: number }> = {
  muscle: { sets: 3, reps: '8–12', rest: '90 s rest', mins: 50 }, strength: { sets: 4, reps: '5', rest: '2–3 min rest', mins: 60 },
  fat: { sets: 3, reps: '12–15', rest: '45–60 s rest', mins: 40 }, fit: { sets: 3, reps: '10', rest: '60 s rest', mins: 40 },
};
const sessionInfo: Record<string, { name: string; works: string }> = {
  'Full body': { name: 'Full body', works: 'Whole body' }, Upper: { name: 'Upper body', works: 'Chest · back · arms' },
  Lower: { name: 'Lower body', works: 'Legs · glutes · core' }, Push: { name: 'Push', works: 'Chest · shoulders' },
  Pull: { name: 'Pull', works: 'Back · biceps' }, Legs: { name: 'Legs', works: 'Quads · hamstrings' },
};
const moves: Record<string, Record<Place, [string, string][]>> = {
  'Full body': { gym: [['Barbell squat', 'Legs'], ['Bench press', 'Chest'], ['Lat pulldown', 'Back']], home: [['Goblet squat', 'Legs'], ['Push-ups', 'Chest'], ['Dumbbell row', 'Back']], both: [['Goblet squat', 'Legs'], ['Dumbbell bench press', 'Chest'], ['Dumbbell row', 'Back']] },
  Upper: { gym: [['Bench press', 'Chest'], ['Seated cable row', 'Back'], ['Shoulder press', 'Shoulders']], home: [['Push-ups', 'Chest'], ['Dumbbell row', 'Back'], ['Pike push-ups', 'Shoulders']], both: [['Dumbbell bench press', 'Chest'], ['Dumbbell row', 'Back'], ['Dumbbell shoulder press', 'Shoulders']] },
  Push: { gym: [['Bench press', 'Chest'], ['Overhead press', 'Shoulders'], ['Triceps pushdown', 'Arms']], home: [['Push-ups', 'Chest'], ['Pike push-ups', 'Shoulders'], ['Bench dips', 'Arms']], both: [['Dumbbell bench press', 'Chest'], ['Dumbbell shoulder press', 'Shoulders'], ['Bench dips', 'Arms']] },
};
const tips: Record<Goal, string> = {
  muscle: 'Leave 1–2 reps in the tank on every set this week.',
  strength: 'Rest 2–3 minutes between your heavy sets.',
  fat: 'Keep rests short, and take a walk on rest days.',
  fit: 'Smooth form first. Add weight once it feels easy.',
};
const food: Record<Goal, { kcal: number; p: number; c: number; f: number; meals: [string, string, number, number, string][] }> = {
  muscle: { kcal: 2600, p: 150, c: 310, f: 80, meals: [['🥣', 'Oats, Greek yogurt & berries', 550, 35, 'oats'], ['🍛', 'Chicken & rice bowl with veg', 750, 50, 'chicken-rice'], ['🥚', 'Eggs on toast + a banana', 450, 25, 'eggs-toast'], ['🐟', 'Salmon, potatoes & greens', 700, 45, 'salmon']] },
  strength: { kcal: 2500, p: 140, c: 290, f: 80, meals: [['🍳', 'Eggs, toast & avocado', 600, 30, 'eggs-avocado'], ['🍝', 'Beef pasta in tomato sauce', 800, 50, 'pasta'], ['🥤', 'Protein shake + peanut toast', 450, 35, 'shake'], ['🍗', 'Chicken, sweet potato & broccoli', 650, 50, 'chicken-potato']] },
  fat: { kcal: 1900, p: 140, c: 180, f: 60, meals: [['🥣', 'Greek yogurt, berries & oats', 350, 30, 'yogurt-bowl'], ['🥗', 'Grilled chicken & quinoa salad', 500, 45, 'quinoa-salad'], ['🍎', 'Apple & cottage cheese', 250, 20, 'apple-cheese'], ['🐟', 'Fish, veg & rice', 600, 45, 'fish-rice']] },
  fit: { kcal: 2200, p: 120, c: 250, f: 70, meals: [['🥣', 'Overnight oats with fruit', 450, 20, 'overnight-oats'], ['🌯', 'Paneer or chicken wrap & salad', 600, 35, 'wrap'], ['🥜', 'Nuts & a banana', 300, 8, 'nuts-banana'], ['🍲', 'Lentil curry with rice', 650, 30, 'lentil-curry']] },
};
const trend: Record<Goal, { title: string; value: string; points: number[] }> = {
  muscle: { title: 'Bench press', value: '67.5 kg', points: [60, 60, 62.5, 62.5, 65, 65, 67.5] },
  strength: { title: 'Squat', value: '92.5 kg', points: [80, 82.5, 85, 85, 87.5, 90, 92.5] },
  fat: { title: 'Body weight', value: '81.6 kg', points: [84, 83.6, 83.1, 82.9, 82.4, 82, 81.6] },
  fit: { title: 'Push-ups', value: '22 reps', points: [12, 13, 15, 16, 18, 20, 22] },
};
const backOnly: Group[] = ['back', 'glutes', 'hamstrings'];
const frontOnly: Group[] = ['chest', 'core', 'quads'];
const prs: Record<Goal, [string, string, string][]> = {
  muscle: [['Bench press', '67.5 kg', '+2.5'], ['Barbell squat', '90 kg', '+5'], ['Lat pulldown', '55 kg', '+5']],
  strength: [['Squat', '92.5 kg', '+5'], ['Deadlift', '120 kg', '+7.5'], ['Bench press', '75 kg', '+2.5']],
  fat: [['Body weight', '81.6 kg', '−2.4'], ['Goblet squat', '24 kg', '+4'], ['Plank', '1:30', '+0:20']],
  fit: [['Push-ups', '22 reps', '+10'], ['Goblet squat', '16 kg', '+4'], ['Plank', '1:15', '+0:30']],
};
const groupLabel: Record<Group, string> = { chest: 'Chest', shoulders: 'Shoulders', arms: 'Arms', core: 'Core', quads: 'Quads', calves: 'Calves', back: 'Back', glutes: 'Glutes', hamstrings: 'Hamstrings' };

const swaps: Record<string, string> = {
  'Bench press': 'Dumbbell bench press', 'Barbell squat': 'Leg press', 'Lat pulldown': 'Assisted pull-up', 'Seated cable row': 'Chest-supported row',
  'Shoulder press': 'Landmine press', 'Overhead press': 'Seated dumbbell press', 'Goblet squat': 'Split squat', 'Push-ups': 'Incline push-ups',
  'Dumbbell row': 'Resistance band row', 'Dumbbell bench press': 'Push-ups', 'Pike push-ups': 'Wall handstand hold', 'Dumbbell shoulder press': 'Arnold press',
};
const afterMeal: Record<Goal, string> = {
  muscle: 'Aim for 30–40 g of protein within a couple of hours. The chicken & rice bowl from your plan is perfect 🍛',
  strength: 'Protein plus carbs after heavy days. The beef pasta from your plan does both 🍝',
  fat: 'Keep it protein-first and light. The chicken & quinoa salad fits your targets 🥗',
  fit: 'Something balanced. Try the paneer or chicken wrap from your plan 🌯',
};

/** Counts up to a number once `run` turns true. */
function useCountUp(target: number, run: boolean, ms = 1100) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!run) { setValue(0); return; }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setValue(target); return; }
    let frame = 0; const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, run, ms]);
  return value;
}

function Spark({ points, color = '#ff8a73' }: { points: number[]; color?: string }) {
  const min = Math.min(...points), max = Math.max(...points), w = 220, h = 70;
  const xy = points.map((v, i) => [(i / (points.length - 1)) * w, h - 8 - ((v - min) / (max - min || 1)) * (h - 16)]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  return <svg className="wk__spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
    <path d={`${line}L${w} ${h}L0 ${h}Z`} fill={color} opacity=".18" />
    <path d={line} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    <circle cx={xy[xy.length - 1][0]} cy={xy[xy.length - 1][1]} r="5" fill={color} stroke="#1c1c1e" strokeWidth="2" />
  </svg>;
}

const restSecs: Record<Goal, number> = { muscle: 90, strength: 150, fat: 60, fit: 60 };
const startLoad: Record<string, string> = {
  'Barbell squat': '70 kg', 'Bench press': '60 kg', 'Lat pulldown': '45 kg', 'Seated cable row': '50 kg', 'Shoulder press': '30 kg', 'Overhead press': '35 kg',
  'Triceps pushdown': '20 kg', 'Goblet squat': '16 kg', 'Dumbbell bench press': '2 × 20 kg', 'Dumbbell row': '22 kg', 'Dumbbell shoulder press': '2 × 12 kg',
};

/** The Train screen: log sets, rest between them, see what's next. */
function TrainTile({ goal, sessionName, exercises }: { goal: Goal; sessionName: string; exercises: [string, string][] }) {
  const sets = plain[goal].sets;
  const reps = plain[goal].reps.split('–')[0];
  const [done, setDone] = useState(1);
  const [rest, setRest] = useState(0);
  useEffect(() => {
    if (!rest) return;
    const id = window.setTimeout(() => setRest(r => Math.max(0, r - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [rest]);
  const [name, muscle] = exercises[0] ?? ['Bench press', 'Chest'];
  const load = startLoad[name] ?? 'Bodyweight';
  const finished = done >= sets;
  const log = () => { if (finished) { setDone(0); setRest(0); return; } setDone(d => d + 1); setRest(done + 1 < sets ? restSecs[goal] : 0); };
  const total = restSecs[goal];
  const mm = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`;
  return <article className="wk__tile wk__tile--train app">
    <header><span className="wk__kicker">Train</span><span className="wk__muted">Today · {sessionName}</span></header>
    <div className="wk__train">
      <div className="wk__ex">
        <div className="wk__exhead"><b>{name}</b><span>{muscle} · Set {Math.min(done + 1, sets)} of {sets}</span></div>
        <table className="wk__sets">
          <thead><tr><th>Set</th><th>Load</th><th>Reps</th><th /></tr></thead>
          <tbody>{Array.from({ length: sets }, (_, i) => <tr key={i} className={i < done ? 'is-done' : i === done ? 'is-now' : ''}>
            <td>{i + 1}</td><td>{load}</td><td>{reps}</td><td><i>{i < done ? '✓' : ''}</i></td>
          </tr>)}</tbody>
        </table>
        <button className="wk__log" onClick={log}>{finished ? 'Exercise done! 🎉 Start over' : rest ? 'Log next set early' : `Log set ${done + 1}`}</button>
      </div>
      <div className="wk__side">
        <div className={`wk__rest${rest ? ' is-on' : ''}`}>
          <svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="25" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="6" /><circle cx="30" cy="30" r="25" fill="none" stroke="var(--coral)" strokeWidth="6" strokeLinecap="round" strokeDasharray="157" strokeDashoffset={157 - (rest / total) * 157} transform="rotate(-90 30 30)" /></svg>
          <div><b>{rest ? mm : finished ? 'Done' : 'Ready'}</b><span>{rest ? 'Rest timer' : finished ? 'Nice work' : 'Go when ready'}</span></div>
          {rest > 0 && <button onClick={() => setRest(0)}>Skip</button>}
        </div>
        <p className="wk__label">Up next</p>
        <ul className="wk__next">{exercises.slice(1).map(([m, g]) => <li key={m}><b>{m}</b><span>{g} · {sets} × {plain[goal].reps}</span></li>)}</ul>
      </div>
      <figure className="wk__howto">
        <span className="wk__phone"><ExerciseScreen /></span>
        <figcaption><b>How to do it</b>Every exercise has a demo and its target muscles</figcaption>
      </figure>
    </div>
  </article>;
}

/** The closing scene: Mochi tastes from a spoon, then lifts the lid on the full feast (the app). */
function Taste({ onUnavailable }: { onUnavailable: (title: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [act, setAct] = useState<'wait' | 'taste' | 'feast'>('wait');
  const timer = useRef(0);
  const play = () => {
    window.clearTimeout(timer.current);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setAct('feast'); return; }
    setAct('taste');
    timer.current = window.setTimeout(() => setAct('feast'), 2200);
  };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { play(); io.disconnect(); } }, { threshold: 0.45 });
    io.observe(el);
    return () => { io.disconnect(); window.clearTimeout(timer.current); };
  }, []);
  const feast = act === 'feast';
  return <div ref={ref} className={`taste is-${act}`}>
    <div className="taste__scene">
      <p className="taste__bubble" aria-live="polite"><b key={act}>{feast ? 'The full feast is waiting in the app! 🍽️' : 'Mmm… that was just a taste 😋'}</b></p>
      <div className="taste__stage">
        <button className="taste__chef" onClick={play} aria-label="Play Mochi's taste again">
          <Mochi size={150} mood={feast ? 'cheer' : act === 'taste' ? 'sleepy' : 'listening'} still={!feast} />
          <svg className="taste__spoon" viewBox="0 0 80 30" aria-hidden="true"><defs><linearGradient id="spoon" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#b9b3ad" /></linearGradient></defs><rect x="0" y="12" width="52" height="7" rx="3.5" fill="url(#spoon)" /><ellipse cx="64" cy="15" rx="15" ry="11" fill="url(#spoon)" /><ellipse cx="64" cy="15" rx="10" ry="7" fill="#ffd3c4" /></svg>
          <span className="taste__yum" aria-hidden="true">😋</span>
        </button>
        <div className="taste__dish" aria-hidden="true">
          <div className="taste__feast">
            <span className="taste__phone"><img src="/assets/setcraft-mark.svg" alt="" /><i>SetCraft</i></span>
            {['🍛', '📈', '💪', '⌚', '🥗', '💤'].map((e, i) => <em key={e} style={{ '--i': i } as React.CSSProperties}>{e}</em>)}
          </div>
          <svg className="taste__lid" viewBox="0 0 220 130"><defs><linearGradient id="lid" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#fdfdfd" /><stop offset=".45" stopColor="#d7d2cd" /><stop offset="1" stopColor="#8f8a86" /></linearGradient></defs><path d="M10 120 Q10 18 110 18 Q210 18 210 120Z" fill="url(#lid)" /><path d="M40 92 Q50 46 96 36" stroke="#fff" strokeWidth="8" strokeLinecap="round" fill="none" opacity=".7" /><rect x="96" y="4" width="28" height="16" rx="8" fill="#a9a39e" /><rect x="0" y="116" width="220" height="10" rx="5" fill="#77726e" /></svg>
          <span className="taste__plate" />
        </div>
      </div>
    </div>
    <div className="taste__copy">
      <div className={`taste__setting${act !== 'wait' ? ' is-served' : ''}`}>
        <svg className="taste__fork" viewBox="0 0 30 150" aria-hidden="true"><defs><linearGradient id="cut" x1="0" x2="1"><stop offset="0" stopColor="#fff" /><stop offset=".55" stopColor="#d9d3cd" /><stop offset="1" stopColor="#9d9792" /></linearGradient></defs><path d="M4 4v34q0 14 8 18v86q0 6 3 6t3-6V56q8-4 8-18V4h-3v32h-3V4h-3v32h-3V4h-3v32H7V4Z" fill="url(#cut)" /></svg>
        <div className="taste__dishplate">
          <span className="taste__psst">Psst… 🤫</span>
          <p>That was <em>just a taste</em></p>
          <span className="taste__yum2" aria-hidden="true">😋</span>
          {['✨', '·', '✨'].map((c, i) => <i key={i} className="taste__crumb" style={{ '--i': i } as React.CSSProperties} aria-hidden="true">{c}</i>)}
        </div>
        <svg className="taste__spoon2" viewBox="0 0 34 150" aria-hidden="true"><ellipse cx="17" cy="24" rx="14" ry="21" fill="url(#cut)" /><ellipse cx="15" cy="21" rx="8" ry="13" fill="#fff" opacity=".45" /><path d="M14 44h6l-1 98q0 6-2 6t-2-6Z" fill="url(#cut)" /></svg>
      </div>
      <h3 className="taste__title display">The full feast is waiting <em>in the app.</em></h3>
      <p className="taste__text">Your real plan, your meals, your progress, and Mochi right beside you, every single day.</p>
      <div className="taste__stores">
        <a className="taste__store" href={site.appStoreUrl} target="_blank" rel="noopener noreferrer"><img src="/assets/app-store.svg" alt="Download on the App Store" width="174" height="58" /></a>
        <button className="taste__store" onClick={() => onUnavailable('android')} aria-label="Get it on Google Play — coming soon"><img src="/assets/google-play-badge.png" alt="" width="195" height="58" /><span>Soon</span></button>
      </div>
      <ul className="taste__facts"><li>Free to download</li><li><mark>14-day free trial</mark></li><li>Cancel anytime</li></ul>
    </div>
  </div>;
}

/** A taste of the plan Mochi builds, and everything around it. The real thing lives in the app. */
export function WeekPreview({ onUnavailable }: { onUnavailable: (title: string) => void }) {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [days, setDays] = useState<number | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [building, setBuilding] = useState(false);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<Group | null>(null);
  const [view, setView] = useState<'front' | 'back'>('front');
  const [mode, setMode] = useState<'trained' | 'planned'>('trained');
  const [chat, setChat] = useState<{ from: 'you' | 'mochi'; text: string }[]>([]);
  const [typing, setTyping] = useState(false);
  const [asked, setAsked] = useState<string[]>([]);
  const chatTimer = useRef(0);
  const timer = useRef(0);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => () => { window.clearTimeout(timer.current); window.clearTimeout(chatTimer.current); }, []);

  const choosePlace = (value: Place) => {
    setPlace(value);
    setBuilding(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setBuilding(false); setReady(true);
      requestAnimationFrame(() => card.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }, 1400);
  };
  const reset = () => { setGoal(null); setDays(null); setPlace(null); setReady(false); setBuilding(false); setPicked(null); setView('front'); setChat([]); setAsked([]); setTyping(false); };

  const step = !goal ? 0 : !days ? 1 : !place ? 2 : 3;
  const say: { text: string; mood: MochiMood } = ready ? { text: 'Done! I built this week around your answers ✨', mood: 'cheer' }
    : building ? { text: 'I’m building your week right now…', mood: 'thinking' }
    : step === 0 ? { text: 'What are you working toward?', mood: 'listening' }
    : step === 1 ? { text: 'Love that 💪 How many days a week?', mood: 'cheer' }
    : { text: 'Noted ✨ Where will you train?', mood: 'listening' };

  const sessions = days ? splits[days] : [];
  const first = sessions[0] ?? 'Full body';
  const info = sessionInfo[first];
  const how = goal ? plain[goal] : plain.muscle;
  const dayOne = place ? (moves[first] ?? moves['Full body'])[place] : [];
  const weight = [4, 3, 2, 2, 2];
  const setsFor = (g: Group) => sessions.reduce((n, s) => { const i = works[s].indexOf(g); return n + (i >= 0 ? weight[i] : 0); }, 0);
  const trained = (Object.keys(groupLabel) as Group[]).filter(g => setsFor(g) > 0).sort((x, y) => setsFor(y) - setsFor(x));
  const totalSets = trained.reduce((n, g) => n + setsFor(g), 0);
  const recovering = (g: Group) => works[first].includes(g);
  const meal = goal ? food[goal] : food.muscle;
  const t = goal ? trend[goal] : trend.muscle;
  const macroMax = Math.max(meal.p, meal.c, meal.f);
  const sleep = [6.8, 7.2, 6.5, 7.6, 7.1, 8.0, 7.5];
  const show = picked ?? trained[0];
  const pick = (g: Group) => { setPicked(g); if (backOnly.includes(g)) setView('back'); if (frontOnly.includes(g)) setView('front'); };
  type Status = 'planned' | 'progress' | 'done';
  const status = (g: Group): Status | null => setsFor(g) === 0 ? null : recovering(g) ? 'progress' : mode === 'planned' ? 'planned' : 'done';
  const palette: Record<'trained' | 'planned', Record<Status, string>> = {
    trained: { planned: '#8ba5c5', progress: '#f2ac48', done: '#37cb95' },
    planned: { planned: '#8ba5c5', progress: '#bda37f', done: '#7cc4a4' },
  };
  const statusLabel: Record<Status, string> = { planned: 'Planned', progress: 'In progress', done: 'Completed' };
  const tint = (g: Group) => { const st = status(g); return st ? palette[mode][st] : null; };
  const week = (() => { const d = new Date(), mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
    const f = (x: Date) => x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); return `${f(mon)} – ${f(sun)}`; })();
  const kcal = useCountUp(meal.kcal, ready);
  const readiness = useCountUp(83, ready, 1400);
  const sets = useCountUp(totalSets, ready);

  // Tiles pop in one by one as they scroll into view.
  useEffect(() => {
    if (!ready || !card.current) return;
    const tiles = card.current.closest('.preview')!.querySelectorAll<HTMLElement>('.wk__tile');
    const io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: 0.15 });
    tiles.forEach((t, i) => { t.style.setProperty('--d', `${(i % 3) * 0.08}s`); io.observe(t); });
    return () => io.disconnect();
  }, [ready]);

  const coachQs = goal && place ? [
    { q: 'What should I eat after training?', a: afterMeal[goal] },
    { q: 'I’m sore today. Should I still train?', a: `A little soreness is normal. If it’s your ${info.works.toLowerCase()}, go lighter today or take a walk. Your recovery bars show when they’re ready 💤` },
    { q: `Can you swap ${dayOne[0]?.[0] ?? 'an exercise'}?`, a: `Sure! Try ${swaps[dayOne[0]?.[0] ?? ''] ?? 'a similar move'} instead. It works the same muscles, and I’ll update your plan 💪` },
  ] : [];
  const ask = (q: string, a: string) => {
    if (typing || asked.includes(q)) return;
    setAsked(list => [...list, q]);
    setChat(list => [...list, { from: 'you', text: q }]);
    setTyping(true);
    window.clearTimeout(chatTimer.current);
    chatTimer.current = window.setTimeout(() => { setTyping(false); setChat(list => [...list, { from: 'mochi', text: a }]); }, 1100);
  };
  const goalWord = goals.find(g => g.id === goal)?.label.toLowerCase() ?? '';

  return <section id="preview" className={`preview panel t-coral${ready ? ' is-ready' : ''}`} data-mood="hide" aria-labelledby="preview-title">
    <div className="wrap preview__inner">
      <div className="preview__head">
        <span className="preview__eyebrow">Try it here</span>
        <h2 id="preview-title" className="display" data-lines><Lines lines={['Want to see', <><em>your</em> week?</>]} /></h2>
        <p className="preview__lede">Three taps and Mochi sketches your week: training, food, recovery and progress. The real, detailed version is built in the app.</p>
      </div>

      <div className="preview__card" ref={card}>
        <div className="preview__top">
          <div className="preview__mochi">
            <Mochi size={ready ? 70 : 96} mood={say.mood} talking={!building} followPointer />
            <p className="preview__say" aria-live="polite"><b key={say.text}>{say.text}</b></p>
          </div>
          {ready && <button className="preview__reset" onClick={reset}><RotateCcw size={14} strokeWidth={2.4} />Try other answers</button>}
        </div>

        {!ready && <ol className="preview__steps" aria-label="Progress">
          {['Goal', 'Days', 'Place'].map((label, i) => <li key={label} className={i < step ? 'is-done' : i === step ? 'is-now' : ''}><i>{i < step ? '✓' : i + 1}</i>{label}</li>)}
        </ol>}

        {!ready && !building && step > 0 && <div className="preview__picked">
          {goal && <span>{goals.find(g => g.id === goal)?.emoji} {goals.find(g => g.id === goal)?.label}</span>}
          {days && <span>📅 {days} days</span>}
          <button onClick={() => { if (days) setDays(null); else setGoal(null); }}>← Back</button>
        </div>}

        {!ready && !building && <div className="preview__ask" key={step}>
          {step === 0 && <div className="preview__chips">{goals.map((g, i) => <button key={g.id} style={{ '--i': i } as React.CSSProperties} onClick={() => setGoal(g.id)}><span className="preview__emoji" aria-hidden="true">{g.emoji}</span><span><b>{g.label}</b><small>{g.hint}</small></span></button>)}</div>}
          {step === 1 && <div className="preview__chips preview__chips--days">{[2, 3, 4, 5].map((n, i) => <button key={n} style={{ '--i': i } as React.CSSProperties} onClick={() => setDays(n)}><b>{n}</b><span>days</span><small>{dayHints[n]}</small></button>)}</div>}
          {step === 2 && <div className="preview__chips preview__chips--place">{places.map((p, i) => <button key={p.id} style={{ '--i': i } as React.CSSProperties} onClick={() => choosePlace(p.id)}><span className="preview__emoji" aria-hidden="true">{p.emoji}</span><span><b>{p.label}</b><small>{p.hint}</small></span></button>)}</div>}
        </div>}

        {building && <div className="preview__building">
          <div className="preview__bar"><i /></div>
          <ul>{['Picking your exercises', 'Balancing your rest days', 'Setting your food targets'].map((t, i) => <li key={t} style={{ animationDelay: `${0.25 + i * 0.35}s` }}>✓ {t}</li>)}</ul>
        </div>}

        {ready && goal && days && place && <div className="wk">
          <ol className="wk__week">
            {DAYS.map((day, i) => {
              const n = slots[days].indexOf(i);
              const sInfo = n >= 0 ? sessionInfo[sessions[n]] : null;
              return <li key={day} className={sInfo ? 'is-train' : ''}><span>{day}</span><b>{sInfo ? sInfo.name : 'Rest'}</b><small>{sInfo ? sInfo.works : 'Recover'}</small></li>;
            })}
          </ol>
          <p className="wk__key"><b>{days} training days</b>, about {how.mins} min each. Rest days help your muscles recover and grow.</p>

          <p className="wk__section"><span>01</span>Your plan</p>
          <div className="wk__grid wk__grid--plan">
            <article className="wk__tile wk__tile--workout">
              <header><span className="wk__kicker">Your workout · by Mochi</span><span className="wk__badge">{places.find(p => p.id === place)?.tag}</span></header>
              <h3>Monday · {info.name}</h3>
              <p className="wk__sub">Works: {info.works} · about {how.mins} min</p>
              <ul className="wk__moves">{dayOne.map(([m, muscle], i) => <li key={m}><i>{i + 1}</i><span><b>{m}</b><small>{muscle}</small></span><em>{how.sets} sets × {how.reps} reps<small>{how.rest}</small></em></li>)}</ul>
              <div className="wk__tip"><Mochi size={34} mood="cheer" still /><p><b>Mochi’s tip</b>{tips[goal]}</p></div>
            </article>
            <article className="wk__tile wk__tile--coach">
              <header><span className="wk__kicker">Mochi · your AI coach</span><span className="wk__live"><i />Online</span></header>
              <div className="wk__coach">
                <div className="wk__thread" aria-live="polite">
                  <div className="wk__msg is-mochi"><Mochi size={30} mood="cheer" still /><p>Hi! I built your {days}-day plan to {goalWord}. Ask me anything, I’m here every day 🧡</p></div>
                  {chat.map((m, i) => <div key={i} className={`wk__msg is-${m.from}`}>{m.from === 'mochi' && <Mochi size={30} mood="cheer" still />}<p>{m.text}</p></div>)}
                  {typing && <div className="wk__msg is-mochi"><Mochi size={30} mood="thinking" still /><p className="wk__typing"><i /><i /><i /></p></div>}
                </div>
                <div className="wk__asks">{coachQs.filter(c => !asked.includes(c.q)).map(c => <button key={c.q} onClick={() => ask(c.q, c.a)} disabled={typing}>{c.q}</button>)}
                  {coachQs.length > 0 && asked.length === coachQs.length && !typing && <p className="wk__more">In the app, Mochi answers anything about your plan, food and recovery.</p>}
                </div>
              </div>
            </article>
            <article className="wk__tile wk__tile--food">
              <header><span className="wk__kicker">Nutrition plan</span><span className="wk__badge">{kcal.toLocaleString('en')} kcal / day</span></header>
              <div className="wk__macros">
                {([['Protein', meal.p, 'var(--coral-deep)'], ['Carbs', meal.c, 'var(--coral)'], ['Fats', meal.f, '#ffc98a']] as const).map(([name, g, color]) => <div key={name}>
                  <span>{name}</span><i><em style={{ width: `${(g / macroMax) * 100}%`, background: color }} /></i><b>{g} g</b>
                </div>)}
                <div className="wk__water"><span>Water</span><div>{Array.from({ length: 8 }, (_, i) => <i key={i} className={i < 5 ? 'is-full' : ''} />)}</div><b>3 L</b></div>
              </div>
              <p className="wk__label">Meal ideas for today</p>
              <ul className="wk__meals">{meal.meals.map(([icon, name, kcal, protein, id]) => <li key={name}>
                <span className="wk__plate" aria-hidden="true"><em>{icon}</em><img src={`/assets/food/${id}.webp`} alt="" loading="lazy" onError={e => { e.currentTarget.remove(); }} /></span>
                <b>{name}</b><small>{kcal} kcal · {protein} g protein</small>
              </li>)}</ul>
            </article>
            <article className="wk__tile wk__tile--ai">
              <header><span className="wk__kicker">Ask your AI · via MCP</span></header>
              <div className="wk__brands">
                <span className="wk__brand"><img src="/assets/brands/chatgpt.svg" alt="" onError={e => { const img = e.currentTarget; if (img.src.endsWith('.svg')) img.src = img.src.replace('.svg', '.png'); else img.style.display = 'none'; }} />ChatGPT</span>
                <span className="wk__brand"><img src="/assets/brands/claude.svg" alt="" onError={e => { const img = e.currentTarget; if (img.src.endsWith('.svg')) img.src = img.src.replace('.svg', '.png'); else img.style.display = 'none'; }} />Claude</span>
              </div>
              <div className="wk__chat">
                <p className="wk__q">How is my {t.title.toLowerCase()} going this month?</p>
                <p className="wk__a">You’re now at {t.value}, and it’s trending the right way. Your Monday sessions are your strongest.</p>
                <p className="wk__q">Which muscle did I train least this week?</p>
                <p className="wk__a">{groupLabel[trained[trained.length - 1]]}, with {setsFor(trained[trained.length - 1])} sets. Add a couple of sets on your next session to even things out.</p>
              </div>
              <p className="wk__small">Connect read-only and ask about your own training. No photos or health data shared.</p>
            </article>
          </div>

          <div className="wk__app">
            <p className="wk__section is-dark"><span>02</span>A peek inside the app</p>
            <div className="wk__grid wk__grid--app">
            <TrainTile goal={goal} sessionName={info.name} exercises={dayOne} />
            <article className="wk__tile wk__tile--body app">
              <header><span className="wk__kicker">Body</span></header>
              <div className="wk__mode" role="group" aria-label="Body view mode">{(['trained', 'planned'] as const).map(m => <button key={m} className={mode === m ? 'is-on' : ''} aria-pressed={mode === m} onClick={() => setMode(m)}>{m === 'trained' ? 'Trained' : 'Planned'}</button>)}</div>
              <div className="wk__bodybar">
                <span className="wk__muted">{mode === 'planned' ? week : 'This week'}</span>
                <span className="wk__muted">{sets} sets {mode === 'planned' ? 'planned' : 'logged'}</span>
              </div>
              <p className="wk__legend">{(mode === 'planned' ? ['planned', 'progress', 'done'] as const : ['progress', 'done'] as const).map(st => <span key={st}><i style={{ background: palette[mode][st] }} />{statusLabel[st]}</span>)}</p>
              <div className="wk__figure">
                <div className="wk__figbox" key={view}>
                  <img src={`/assets/body/${view}.webp`} alt={`${view === 'front' ? 'Front' : 'Back'} of the body, with this week's trained muscles highlighted`} width="400" height="760" />
                  {Object.keys(bodyHit[view]).map(k => { const g = k as Group, c = tint(g); if (!c) return null; const url = `url(/assets/body/${view}-${g}.webp)`;
                    return <i key={g} className={`wk__mask${show === g ? ' is-on' : ''}`} style={{ background: c, WebkitMaskImage: url, maskImage: url }} />; })}
                  <svg className="wk__hit" viewBox="0 0 400 760">{Object.entries(bodyHit[view]).map(([k, ps]) => tint(k as Group) && ps.map((pts, i) => <polygon key={k + i} points={pts} onClick={() => pick(k as Group)}><title>{groupLabel[k as Group]}</title></polygon>))}</svg>
                </div>
              </div>
              <div className="wk__flip" role="group" aria-label="Body view">{(['front', 'back'] as const).map(v => <button key={v} className={view === v ? 'is-on' : ''} aria-pressed={view === v} onClick={() => setView(v)}>{v === 'front' ? 'Front' : 'Back'}</button>)}</div>
              <div className="wk__musclechips">{trained.slice(0, 6).map(g => <button key={g} className={show === g ? 'is-on' : ''} onClick={() => pick(g)}>{groupLabel[g]}</button>)}</div>
              {show && <div className="wk__sheet" aria-live="polite">
                <span className="wk__badge" style={{ color: tint(show) ?? undefined }}>{statusLabel[status(show) ?? 'done']}</span>
                <b>{groupLabel[show]}</b>
                <dl><div><dt>Sets</dt><dd>{setsFor(show)}</dd></div><div><dt>Reps</dt><dd>{setsFor(show) * 10}</dd></div><div><dt>Sessions</dt><dd>{sessions.filter(x => works[x].includes(show)).length}</dd></div></dl>
              </div>}
            </article>
            <article className="wk__tile wk__tile--progress app">
              <header><span className="wk__kicker">Progress</span><span className="wk__muted">This week</span></header>
              <div className="wk__activity">
                <div><b>{days}</b><span>Days trained</span></div>
                <ol>{DAYS.map((d, i) => <li key={d} className={slots[days].includes(i) ? 'is-on' : ''}><small>{d[0]}</small><i /></li>)}</ol>
              </div>
              <p className="wk__label">Muscle training · logged sets</p>
              <div className="wk__bars">{trained.slice(0, 4).map(g => <div key={g}><b>{setsFor(g)}</b><i style={{ height: `${(setsFor(g) / setsFor(trained[0])) * 100}%` }} /><span>{groupLabel[g]}</span></div>)}</div>
              <div className="wk__recent"><div><span>{t.title}</span><b>{t.value}</b></div><Spark points={t.points} color="#5ec8be" /></div>
              <p className="wk__label">Personal records · last 6 weeks</p>
              <ul className="wk__prs">{prs[goal!].map(([n, v, up]) => <li key={n}><span>🏆</span><div><b>{n}</b><small>{v}</small></div><em>{up}</em></li>)}</ul>
              <div className="wk__streak"><span>🔥</span><div><b>3-week streak</b><small>Mochi’s proud of you</small></div><Mochi size={40} mood="cheer" still /></div>
            </article>
            <article className="wk__tile wk__tile--sleep app">
              <header><span className="wk__kicker">Sleep &amp; recovery</span></header>
              <div className="wk__ready">
                <svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="25" fill="none" stroke="#2c2c2e" strokeWidth="6" /><circle cx="30" cy="30" r="25" fill="none" stroke="var(--coral)" strokeWidth="6" strokeLinecap="round" strokeDasharray="157" strokeDashoffset="27" transform="rotate(-90 30 30)" /></svg>
                <div><b>{readiness}</b><span>Ready today</span></div>
              </div>
              <p className="wk__label">Sleep · last 7 days <em>7 h 30 m</em></p>
              <div className="wk__sleep">{sleep.map((h, i) => <i key={i} style={{ height: `${(h / 8.5) * 100}%` }} className={i === 6 ? 'is-today' : ''} />)}</div>
              <p className="wk__label">Muscle recovery</p>
              <ul className="wk__recover">{trained.slice(0, 4).map(g => <li key={g}><span>{groupLabel[g]}</span><i><em style={{ width: recovering(g) ? '55%' : '100%' }} className={recovering(g) ? 'is-amber' : 'is-green'} /></i><small>{recovering(g) ? '~48 h' : 'Ready'}</small></li>)}</ul>
            </article>
            <article className="wk__tile wk__tile--watch app">
              <header><span className="wk__kicker"><Watch size={13} strokeWidth={2.6} />Apple Watch</span></header>
              <div className="wk__watch">
                <span className="wk__watch-img"><img src="/assets/app/apple-watch.webp" alt="SetCraft on Apple Watch logging a bench press set" /></span>
                <div className="wk__watch-copy">
                  <b>Your workout, on your wrist</b>
                  <p>Leave your phone in the bag. SetCraft runs right on your Apple Watch.</p>
                  <ul><li>Log every set with a tap</li><li>Rest timer on your wrist</li><li>Finish workouts from your watch</li></ul>
                </div>
              </div>
            </article>
            </div>
          </div>
          <p className="wk__note">A preview with example numbers. In the app, Mochi also asks about your experience, equipment and limitations, and your plan grows with you as you log.</p>
        </div>}
      </div>

      {ready && <Taste onUnavailable={onUnavailable} />}
    </div>
  </section>;
}
