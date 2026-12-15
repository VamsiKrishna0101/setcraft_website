import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { Mochi } from '../mochi/Mochi';
import type { MochiMood } from '../mochi/Mochi';
import { MochiToy } from '../mochi/MochiToy';
import { site } from '../../config/site';

/** What Mochi says while packing for Google Play. */
const packingLines: { text: string; mood: MochiMood }[] = [
  { text: "Psst… I'm packing my bags for Google Play 🎒", mood: 'cheer' },
  { text: 'Folding the workout plans. Carefully. 📋', mood: 'thinking' },
  { text: 'Squeezing in the body diagram… it fits! 💪', mood: 'listening' },
  { text: 'Almost there, Android friends. Hold tight ✨', mood: 'cheer' },
];
const pokeLine = { text: "Hey! I'm busy packing 😤", mood: 'cheer' as MochiMood };

function AndroidSoon({ onClose }: { onClose: () => void }) {
  const [line, setLine] = useState(0);
  const [poked, setPoked] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setLine(i => (i + 1) % packingLines.length), 3200);
    return () => window.clearInterval(timer);
  }, []);
  const poke = () => { setPoked(true); window.setTimeout(() => setPoked(false), 1600); };
  const say = poked ? pokeLine : packingLines[line];

  return <>
    <div className="android__stage">
      <span className="android__glow" aria-hidden="true" />
      <p className="say android__say" aria-live="polite">
        <span className="say__lang">Mochi</span>
        <span key={poked ? 'poke' : line} className="say__text">{say.text}</span>
      </p>
      <MochiToy onPoke={poke}><Mochi size={128} mood={say.mood} talking={!poked && say.mood !== 'thinking'} followPointer label="Mochi packing for Google Play" /></MochiToy>
      <span className="android__bag" aria-hidden="true">🎒</span>
    </div>
    <span className="android__pill"><i aria-hidden="true" />Android · Coming very soon</span>
    <h2 id="availability-title">Almost on <em>Android.</em></h2>
    <p>SetCraft is landing on the Google Play Store very soon. Same personal plans, same Mochi, same over-the-top cheering when you beat your last set.</p>
    <div className="android__pack" aria-hidden="true"><span className="android__pack-label">Packing for Google Play</span><span className="android__bar"><i /></span></div>
    <div className="android__actions">
      <button className="btn btn--solid" onClick={onClose}><span className="btn__dot" />Got it, Mochi</button>
      <a className="android__ios" href={site.appStoreUrl} target="_blank" rel="noopener noreferrer">On iPhone? Get it on the App Store <ArrowUpRight size={15} /></a>
    </div>
  </>;
}

/** Opened with title "android" for Google Play / Android taps; any other title shows a generic "coming soon". */
export function AvailabilityDialog({ title, onClose }: { title: string | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (title && !dialog?.open) dialog?.showModal();
    if (!title && dialog?.open) dialog?.close();
  }, [title]);
  const isAndroid = title === 'android';
  return <dialog ref={ref} className={`availability-dialog${isAndroid ? ' availability-dialog--android' : ''}`} aria-labelledby="availability-title" onCancel={onClose} onClose={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <button className="icon-btn dialog-close" aria-label="Close dialog" onClick={onClose}><X size={20} /></button>
    {isAndroid ? (title && <AndroidSoon onClose={onClose} />) : <>
      <Mochi size={110} mood="sleepy" />
      <span className="eyebrow">A little more to come</span>
      <h2 id="availability-title">{title}</h2>
      <p>{`${title ?? 'More information'} details will be available here soon.`}</p>
      <button className="btn btn--solid" onClick={onClose}>Got it</button>
    </>}
  </dialog>;
}
