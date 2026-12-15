import { useEffect, useRef, useState } from 'react';
import { Label, Lines } from '../ui/Lines';

const extras = [
  { name: 'Muscle readiness', text: 'Check how ready your muscles are before you train. A ten-second check-in on sleep, energy and soreness gives you a readiness estimate for the day, so you know whether to push or take it easy.', img: '/assets/app/check-in.webp', alt: 'Daily check-in asking about sleep, rest, energy and soreness' },
  { name: 'Apple Health and Health Connect', text: 'Steps, sleep, heart data and workouts come in on their own. Read-only, and you can switch it off whenever you like.', img: '/assets/app/health-sync.webp', alt: 'SetCraft health sync screen reading heart rate, steps, sleep and workouts' },
  { name: 'Apple Watch', text: 'Manage your workouts and reach SetCraft’s key features right from your wrist. Your phone can stay in the bag.', img: '/assets/app/apple-watch.webp', alt: 'SetCraft on Apple Watch showing a bench press set with a rest timer' },
  { name: 'Exercise library', text: 'Every exercise has a demonstration, the muscles it works, and step-by-step form cues.', img: '/assets/app/exercise-library.webp', alt: 'Incline dumbbell press with target muscles highlighted' },
  { name: 'Rest timer', text: 'Counts down between sets. Add thirty seconds if you need them. Nobody is judging.', img: '/assets/app/rest-timer.webp', alt: 'Rest timer counting down 2:15' },
  { name: 'Progress photos', text: 'An optional photo after a finished workout. Months later, you will be glad you took it.', img: '/assets/app/photo-prompt.webp', alt: 'Workout complete prompt offering to take a progress photo' },
  { name: 'Works with ChatGPT and Claude', text: 'Connect SetCraft to ChatGPT or Claude with MCP, then ask them anything about your plans, workouts and progress. Read-only, no photos or health data, and you can revoke it anytime.', img: '/assets/app/claude.webp', alt: 'SetCraft settings for connecting an AI assistant with read-only access' },
];

export function Extras() {
  const [active, setActive] = useState<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const float = useRef<HTMLDivElement>(null);

  // On a mouse, the screenshot for the hovered row trails the cursor, and keeps
  // tracking it while the page scrolls underneath (wheel or keyboard).
  useEffect(() => {
    const host = list.current, card = float.current;
    if (!host || !card || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let x = 0, y = 0, tx = 0, ty = 0, frame = 0, placed = false, inside = false;
    let cx = 0, cy = 0;
    const tick = () => {
      const dx = tx - x, dy = ty - y;
      x += dx * 0.18; y += dy * 0.18;
      const tilt = Math.max(-10, Math.min(10, dx * 0.08));
      card.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${tilt.toFixed(2)}deg)`;
      frame = Math.abs(dx) + Math.abs(dy) > 0.4 ? requestAnimationFrame(tick) : 0;
    };
    const aim = () => {
      const box = host.getBoundingClientRect();
      tx = cx - box.left; ty = cy - box.top;
      if (!placed) { x = tx; y = ty; placed = true; }
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const move = (event: PointerEvent) => { cx = event.clientX; cy = event.clientY; inside = true; aim(); };
    const leave = () => { inside = false; placed = false; };
    const scroll = () => {
      if (!inside) return;
      // The cursor stays put while the list moves: find which row is under it now.
      const box = host.getBoundingClientRect();
      if (cy < box.top || cy > box.bottom || cx < box.left || cx > box.right) { inside = false; placed = false; setActive(null); return; }
      const rows = host.querySelectorAll<HTMLLIElement>('.extras__list li');
      rows.forEach((row, i) => { const r = row.getBoundingClientRect(); if (cy >= r.top && cy < r.bottom) setActive(i); });
      aim();
    };
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => { host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave); window.removeEventListener('scroll', scroll); cancelAnimationFrame(frame); };
  }, []);

  return <section className="extras" data-mood="listening" aria-labelledby="extras-title">
    <div className="wrap">
      <Label index="04">The small things</Label>
      <h2 id="extras-title" className="display" data-lines><Lines lines={[<>Also <em>in there.</em></>]} /></h2>
      <div className="extras__host" ref={list} onPointerLeave={() => setActive(null)}>
        <ul className="extras__list">
          {extras.map((item, i) => <li key={item.name} data-reveal onPointerEnter={() => setActive(i)}>
            <span className="extras__n">{String(i + 1).padStart(2, '0')}</span>
            <h3 className="display">{item.name}</h3>
            <p>{item.text}</p>
            {item.img && <img className="extras__thumb" src={item.img} alt={item.alt} loading="lazy" />}
          </li>)}
        </ul>
        <div className="extras__float" ref={float} aria-hidden="true">
          {extras.map((item, i) => item.img && <img key={item.name} src={item.img} alt="" loading="lazy" className={i === active ? 'is-on' : ''} />)}
        </div>
      </div>
    </div>
  </section>;
}
