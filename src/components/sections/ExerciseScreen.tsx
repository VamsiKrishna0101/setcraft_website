import { useState } from 'react';

/** The app's exercise page (Barbell Bench Press), as it looks in SetCraft. */
export function ExerciseScreen() {
  const [side, setSide] = useState<'front' | 'back'>('front');
  return <div className="ex" aria-label="SetCraft exercise page for the barbell bench press">
    <div className="ex__nav"><span aria-hidden="true">‹</span><div><b>Barbell Bench Press</b><small>pectorals · barbell</small></div></div>
    <div className="ex__seg"><span className="is-on">Info</span><span>Progress</span></div>
    <div className="ex__demo"><img src="/assets/app/bench-demo.webp" alt="Barbell bench press demonstration, chest highlighted" width="330" height="258" /></div>
    <div className="ex__card">
      <div className="ex__cardhead"><div><b>Target muscles</b><small>pectorals</small></div><span aria-hidden="true">⌃</span></div>
      <div className="ex__seg ex__seg--sm">{(['front', 'back'] as const).map(v => <button key={v} className={side === v ? 'is-on' : ''} onClick={() => setSide(v)}>{v === 'front' ? 'Front' : 'Back'}</button>)}</div>
      <div className="ex__fig">{side === 'front'
        ? <img src="/assets/app/target-chest.webp" alt="Front of the body with the chest and front shoulders highlighted" width="320" height="760" />
        : <img className="is-back" src="/assets/body-back.webp" alt="Back of the body" width="412" height="720" />}</div>
      <p className="ex__muscle"><span><i />Primary muscle</span><b>Chest</b></p>
      <p className="ex__muscle is-2"><span><i />Secondary muscles</span><b>Triceps · Shoulders</b></p>
    </div>
    <div className="ex__card">
      <div className="ex__cardhead"><div><b>How to perform</b></div></div>
      <ol className="ex__steps"><li>Lie on the bench with your eyes under the bar.</li><li>Grip just wider than shoulders and unrack.</li><li>Lower the bar to mid-chest with control.</li><li>Press back up until your arms are straight.</li></ol>
    </div>
  </div>;
}
