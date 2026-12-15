import { useEffect, useRef } from 'react';
import { Mochi } from '../components/mochi/Mochi';
import { site } from '../config/site';
import { fetchCode, recordClick } from './api';
import { platforms } from './format';
import type { PlatformId } from './types';
import { CopyButton, Shell, useLoad } from './ui';

/** setcraft.fit/c/MAYA20?from=tiktok: what a follower sees after tapping a creator's link. */
export function Referral({ code }: { code: string }) {
  const { data, error, loading, reload } = useLoad(() => fetchCode(code));
  const counted = useRef(false);
  useEffect(() => {
    if (!data?.isActive || counted.current) return; counted.current = true;
    const from = new URLSearchParams(window.location.search).get('from') ?? '';
    recordClick(data.code, (from in platforms ? from : 'other') as PlatformId).catch(() => { /* counting never gets in the way */ });
  }, [data]);

  const store = <a href={site.appStoreUrl} target="_blank" rel="noopener noreferrer"><img src="/assets/app-store.svg" alt="Download on the App Store" width="186" height="62" /></a>;
  return <Shell narrow>
    <section className="cp-done cp-ref" aria-busy={loading}>
      <Mochi size={112} mood={data ? 'cheer' : 'listening'} />
      {data?.isActive ? <>
        <h1 className="display">{data.discountPercent}% off SetCraft</h1>
        <p className="lede">{data.creatorName} saved you a discount. Copy the code, then use it in the app.</p>
        <div className="cp-ref__code"><strong>{data.code}</strong><CopyButton text={data.code} label="Copy code" className="btn btn--solid btn--sm" /></div>
        {store}
        <ol><li>Download SetCraft on your iPhone.</li><li>Answer Mochi’s questions to see your plan.</li><li>On the membership screen, tap <b>Have a code?</b> and paste it.</li></ol>
        <p className="cp-note">{data.creatorName} earns money when you pay for a membership with this code. Android is coming soon.</p>
      </> : data || error ? <>
        <h1 className="display">{error ? 'We couldn’t open this code' : 'This code has ended'}</h1>
        <p className="lede">{error} You can still try SetCraft from the App Store.</p>
        {store}{error && <button className="cp-link" onClick={reload}>Try the code again</button>}
      </> : <p className="cp-note">Opening your discount…</p>}
    </section>
  </Shell>;
}
