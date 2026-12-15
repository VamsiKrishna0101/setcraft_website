import { useState, type CSSProperties } from 'react';
import { Check } from 'lucide-react';
import { Mochi } from '../components/mochi/Mochi';
import { site } from '../config/site';
import { cleanCode } from './format';
import { PublicActions, Shell } from './ui';

const steps = [
  { title: 'Apply', text: 'Tell us where you post and how to reach you. It takes a couple of minutes.' },
  { title: 'Agree your rate', text: 'We look at your profile and make you an offer. You can tell us what you want to earn.' },
  { title: 'Share your code', text: 'You get your own code, a link and a login. Post them wherever your followers are.' },
  { title: 'Get paid', text: 'See every new member in your dashboard, and withdraw your money whenever you want.' },
];
const money = [
  { name: 'Pending', when: 'The day they pay', text: 'A follower buys a membership with your code. Your earning shows up straight away.' },
  { name: 'Ready', when: '30 days later', text: 'We wait 30 days in case they ask Apple for a refund. If they don’t, the money is yours.' },
  { name: 'Paid', when: 'Any day you like', text: 'Tap Withdraw and we send everything that is ready. No fixed payday to wait for.' },
];
const questions = [
  { q: 'How much will I earn?', a: 'Your rate is agreed with you before you start, because every creator is different. It can be a fixed amount for each member or a share of what they pay. You always see your rate in your dashboard.' },
  { q: 'Do I need a lot of followers?', a: 'No. We look at how many people really watch your posts and whether they care about training. A small, active audience is welcome.' },
  { q: 'When can I withdraw?', a: 'Any day, once an earning is ready. Earnings become ready 30 days after the member pays, because Apple can refund them in that time. You withdraw your whole ready balance to PayPal, Wise or UPI.' },
  { q: 'What happens if someone gets a refund?', a: 'That member’s earning is removed. Apple can sometimes refund after the 30 days. If we already paid you, we take that amount from your next withdrawal.' },
  { q: 'What if a follower starts with a free trial?', a: 'You see them in your dashboard as a trial. Your earning starts when they make their first payment.' },
  { q: 'Can I see who used my code?', a: 'You see the date, plan and payment status of each member, but never their name or email.' },
  { q: 'Do I have to say it’s an ad?', a: 'Yes. Label every post as an ad or paid partnership, using the platform’s own label where there is one. Don’t promise health or body results.' },
  { q: 'Is SetCraft on Android?', a: 'Not yet. Right now it’s on iPhone and Apple Watch, so your code works for followers with an iPhone.' },
];

export function Landing() {
  const [name, setName] = useState('');
  const code = cleanCode(name);
  return <Shell actions={<PublicActions />} links={[['#how', 'How it works'], ['#earnings', 'Earnings'], ['#faq', 'FAQ']]}>
    <section className="wrap cl-hero">
      <div className="cl-hero__copy">
        <h1 className="display">Put your name <em>on a code.</em></h1>
        <p className="lede">Share SetCraft with your followers. They get a discount, and you earn money each time one of them becomes a paying member.</p>
        <div className="cl-hero__go"><a className="btn btn--solid" href="/creator/apply"><span className="btn__dot" />Apply to join</a><span>Free to join. No contract to keep posting.</span></div>
      </div>
      <div className="cl-stage">
        <div className="cl-stage__mochi"><Mochi size={132} mood={code ? 'cheer' : 'listening'} followPointer /></div>
        <div className="cl-ticket">
          <div className="cl-ticket__main">
            <span>SetCraft membership</span>
            <strong key={code ? 'mine' : 'sample'} style={{ '--n': Math.max(code.length || 8, 6) } as CSSProperties}>{code || 'YOURNAME'}</strong>
            <span>A discount for your followers</span>
          </div>
          <div className="cl-ticket__stub"><span>Earnings for you</span></div>
        </div>
        <label className="cl-try"><span>See it with your name</span>
          <input type="text" value={name} maxLength={24} placeholder="Type your name" autoComplete="off" onChange={e => setName(e.target.value)} /></label>
      </div>
    </section>

    <section id="how" className="wrap cl-how" aria-labelledby="how-title">
      <h2 id="how-title" className="display">How it works</h2>
      <ol>{steps.map((s, i) => <li key={s.title}><span className="display" aria-hidden="true">{i + 1}</span><h3>{s.title}</h3><p>{s.text}</p></li>)}</ol>
    </section>

    <section id="earnings" className="cl-money t-ink" aria-labelledby="money-title">
      <div className="wrap">
        <h2 id="money-title" className="display">Follow the money</h2>
        <ol className="cl-track">{money.map(m => <li key={m.name}><b>{m.when}</b><h3 className="display">{m.name}</h3><p>{m.text}</p></li>)}</ol>
        <div className="cl-count">
          <p><Check size={20} /><span><b>You earn when</b> someone uses your code or link and pays for a membership.</span></p>
        </div>
      </div>
    </section>

    <section id="faq" className="wrap cl-faq" aria-labelledby="faq-title">
      <div><h2 id="faq-title" className="display">Before you ask</h2><p className="lede">Something else? Add it to your application or <a className="textlink" href={`mailto:${site.supportEmail}?subject=Creator%20program`}>email us</a>.</p></div>
      <div>{questions.map(x => <details key={x.q} name="creator-faq"><summary>{x.q}</summary><p>{x.a}</p></details>)}</div>
    </section>

    <section className="cl-end t-coral"><div className="wrap">
      <h2 className="display">Your followers train. You get paid.</h2>
      <a className="btn btn--solid" href="/creator/apply">Apply to join</a>
    </div></section>
    <footer className="wrap cl-foot"><a href="/">SetCraft home</a><a href={site.privacyUrl}>Privacy</a><a href={site.termsUrl}>Terms</a><a href={`mailto:${site.supportEmail}`}>Support</a><span>© {new Date().getFullYear()} SetCraft</span></footer>
  </Shell>;
}
