import { useState } from 'react';
import { faqs } from '../../data/content';
import { site } from '../../config/site';
import { Label, Lines } from '../ui/Lines';
import { Mochi } from '../mochi/Mochi';

export function Faq() {
  const [open, setOpen] = useState(-1);
  return <section id="faq" className="faq" data-mood="thinking" aria-labelledby="faq-title">
    <div className="wrap faq__wrap">
      <div className="faq__head">
        <Label index="06">Good to know</Label>
        <h2 id="faq-title" className="display" data-lines><Lines lines={[<em>Questions.</em>]} /></h2>
        <p className="lede" data-reveal>Something missing? <a className="textlink" href={`mailto:${site.supportEmail}`}>Email us</a> and a person will answer.</p>
        <div className="faq__mochi" aria-hidden="true">
          <Mochi size={92} mood={open >= 0 ? 'cheer' : 'thinking'} followPointer />
          <span key={open >= 0 ? 'a' : 'q'} className="faq__say">{open >= 0 ? 'Good question! 👀' : 'Ask me anything 💬'}</span>
        </div>
      </div>
      <div className="faq__list">{faqs.map((item, i) => <details key={item.question} name="faq"
        onToggle={e => { const isOpen = (e.currentTarget as HTMLDetailsElement).open; setOpen(o => isOpen ? i : o === i ? -1 : o); }}>
        <summary><i>{String(i + 1).padStart(2, '0')}</i>{item.question}<span aria-hidden="true" /></summary>
        <p>{item.answer}</p>
      </details>)}</div>
    </div>
  </section>;
}
