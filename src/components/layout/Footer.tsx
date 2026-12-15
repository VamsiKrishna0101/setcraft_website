import { useState } from 'react';
import { ArrowUp, Camera } from 'lucide-react';
import { navigation, site } from '../../config/site';
import { Mochi } from '../mochi/Mochi';

/** The last stop before the App Store: scan on desktop, one tap on a phone. */
export function Footer({ onUnavailable }: { onUnavailable: (title: string) => void }) {
  const [excited, setExcited] = useState(false);
  const store = site.appStoreUrl;
  return <footer id="download" className="footer footer--store t-ink" data-mood="cheer"><div className="wrap">
    <div className="store">
      <div className="store__copy">
        <h2 className="store__title display">Your first week is <em>one tap</em> away.</h2>
        <p className="store__sub">Free to download, with a <mark>14-day free trial</mark>.<span>On iPhone and Apple&nbsp;Watch.</span></p>
        <div className="store__badges">
          <a className="store__badge" href={store} target="_blank" rel="noopener noreferrer">
            <img src="/assets/app-store.svg" alt="Download on the App Store" width="174" height="58" />
          </a>
          <button className="store__badge" onClick={() => onUnavailable('android')} aria-label="Get it on Google Play — coming soon">
            <img src="/assets/google-play-badge.png" alt="" width="195" height="58" />
            <span className="store__soon">Soon</span>
          </button>
        </div>
        <div className="store__more">
        <a className="store__gram" href={site.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Follow Mochi on Instagram, @setcraft.fit">
          <span className="store__polaroid" aria-hidden="true">
            <span className="store__polaroid-in">
              <span className="store__polaroid-front">
                <span className="store__snap"><Mochi size={62} mood="cheer" still /><i className="store__flash" /><em>✌️</em></span>
                <span className="store__caption">me, today ✨</span>
              </span>
              <span className="store__polaroid-back"><img src="/assets/instagram-qr.png" alt="" width="150" height="178" /></span>
            </span>
          </span>
          <span className="store__gram-copy">
            <small><Camera size={13} strokeWidth={2.6} /> Mochi’s on Instagram</small>
            <b>@setcraft.fit</b>
            <span>Form tips, gym memes and Mochi being Mochi.</span>
            <span className="store__gram-btn">Follow me 📸</span>
          </span>

        </a>
        <a className="store__gram store__creator" href="/creator">
          <span className="store__coupon" aria-hidden="true"><Mochi size={58} mood="cheer" still /><span><b>YOU</b><small>your code</small></span></span>
          <span className="store__gram-copy">
            <b>Got followers?</b>
            <span>Share SetCraft with them and get paid.</span>
            <span className="store__gram-btn">Become a creator</span>
          </span>
        </a>
        </div>
      </div>

      <div className={`store__qrzone${excited ? ' is-excited' : ''}`} onPointerEnter={() => setExcited(true)} onPointerLeave={() => setExcited(false)}>
      <a className="store__qr" href={store} target="_blank" rel="noopener noreferrer" aria-label="Open SetCraft on the App Store">
        <span className="store__peek" aria-hidden="true">
          <span className="store__say"><span>Scan me with your iPhone 📷</span><span>Yes! That one! 📱</span></span>
          <Mochi size={104} mood={excited ? 'cheer' : 'listening'} followPointer />
        </span>
        <span className="store__card">
          <img src="/assets/appstore-qr.svg" alt="QR code linking to SetCraft on the App Store" width="190" height="190" />
          <span className="store__cap">Point your camera here</span>
        </span>
      </a>
      </div>
    </div>

    <div className="footer__bottom">
      <nav aria-label="Footer">{navigation.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</nav>
      <div className="footer__legal">
        <a href={site.privacyUrl}>Privacy</a><a href={site.termsUrl}>Terms</a><a href={`mailto:${site.supportEmail}`}>Support</a><a href={site.instagramUrl} target="_blank" rel="noopener noreferrer">Instagram</a>
        <span>© {new Date().getFullYear()} SetCraft</span>
        <a className="footer__up" href="#top" aria-label="Back to top"><ArrowUp size={16} strokeWidth={2.4} /></a>
      </div>
    </div>
  </div></footer>;
}
