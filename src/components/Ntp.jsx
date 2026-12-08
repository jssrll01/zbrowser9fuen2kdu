import { memo, useEffect, useState } from 'react';
import { Icon } from './Icons.jsx';
import { Favicon, Dialog, Popup, PItem, useLongPress } from './Ui.jsx';
import { useStore } from '../lib/store.js';
import { navigate, saveShortcut, removeShortcut } from '../lib/engine.js';
import { zw } from '../lib/zwebview.js';

const FEED = [
  { id: 1, t: 'Ten quick weeknight dinners you can make in 20 minutes', src: 'Daily Digest', age: '3h', big: false, h: 20 },
  { id: 2, t: 'How to speed up an older Android phone without resetting it', src: 'Tech Notes', age: '5h', big: true, h: 215 },
  { id: 3, t: 'Why your phone battery drains faster in cold weather', src: 'Gadget Lab', age: '8h', big: false, h: 160 },
  { id: 4, t: 'The best free tools for learning to code this year', src: 'Dev Weekly', age: '1d', big: true, h: 265 },
  { id: 5, t: 'Small habits that make busy mornings easier', src: 'Life Simple', age: '1d', big: false, h: 330 },
  { id: 6, t: 'A beginner’s guide to setting up a home network', src: 'Net Basics', age: '2d', big: false, h: 95 },
  { id: 7, t: 'What’s new in web design: trends worth trying', src: 'Design Daily', age: '2d', big: true, h: 300 }
];

const Tile = memo(function Tile({ s, i, onOpen, onEdit }) {
  const lp = useLongPress(() => onEdit(s));
  return (
    <button className="tile rip press" style={{ '--i': i }} onClick={() => onOpen(s.url)} {...lp}>
      <span className="tile-c"><Favicon url={s.url} size={26} /></span>
      <span className="l">{s.title}</span>
    </button>
  );
});

const Thumb = ({ h, big }) => <div className={big ? 'fbig-img' : 'fc-thumb'} style={{ background: 'linear-gradient(135deg,hsl(' + h + ' 70% 62%),hsl(' + (h + 45) + ' 70% 42%))' }} />;

const Card = memo(function Card({ c, i, onOpen, onHide }) {
  const [menu, setMenu] = useState(false);
  return (
    <article className="fcard" style={{ '--i': i }}>
      <div className="fc-top" onClick={() => onOpen(c.t)}>
        <h3 className="fc-title">{c.t}</h3>
        {!c.big && <Thumb h={c.h} />}
      </div>
      {c.big && <div onClick={() => onOpen(c.t)}><Thumb h={c.h} big /></div>}
      <div className="fc-meta">
        <span className="fc-av">{c.src[0]}</span>
        <span className="fc-src">{c.src} · {c.age}</span>
        <button className="ibtn rip sm" aria-label="Share" onClick={() => zw.share({ text: c.t })}><Icon name="share" size={20} /></button>
        <button className="ibtn rip sm" aria-label="More" onClick={() => setMenu(true)}><Icon name="more" size={20} /></button>
      </div>
      <Popup open={menu} onClose={() => setMenu(false)} origin="top right" style={{ right: 16, top: '38%' }}>
        <PItem icon="close" label="Hide this story" onClick={() => { setMenu(false); onHide(c.id); }} />
      </Popup>
    </article>
  );
});

export const Ntp = memo(function Ntp({ tab }) {
  const shortcuts = useStore((s) => s.shortcuts);
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState([]);
  const [dlg, setDlg] = useState(null);
  useEffect(() => { const h = setTimeout(() => setReady(true), 450); return () => clearTimeout(h); }, []);
  const open = (u) => navigate(tab.id, u);

  if (tab.incognito) {
    return (
      <div className="ntp incog">
        <Icon name="chrome" size={64} />
        <h2>You’ve gone Incognito</h2>
        <p>Others who use this device won’t see your activity, so you can browse more privately. This won’t change how data is collected by websites you visit and the services they use.</p>
        <p>ZBrowser won’t save your browsing history, cookies and site data, or information entered in forms. Your activity might still be visible to websites you visit, your employer or school, and your internet service provider.</p>
      </div>
    );
  }
  return (
    <div className="ntp">
      <div className="sc-row">
        {shortcuts.map((s, i) => <Tile key={s.id} s={s} i={i} onOpen={open} onEdit={(x) => setDlg({ ...x })} />)}
        <button className="tile rip press" style={{ '--i': shortcuts.length }} onClick={() => setDlg({ title: '', url: '' })}>
          <span className="tile-c"><Icon name="add" /></span><span className="l">Add shortcut</span>
        </button>
      </div>
      <div className="feed">
        {!ready ? [0, 1, 2].map((k) => <div className="sk" key={k} />) : FEED.filter((c) => !hidden.includes(c.id)).map((c, i) => (
          <Card key={c.id} c={c} i={i} onOpen={open} onHide={(id) => setHidden((h) => [...h, id])} />
        ))}
      </div>
      <Dialog
        open={!!dlg} onClose={() => setDlg(null)} title={dlg && dlg.id ? 'Edit shortcut' : 'Add shortcut'}
        actions={dlg && (
          <>
            {dlg.id && <button className="tbtn rip" onClick={() => { removeShortcut(dlg.id); setDlg(null); }}>Remove</button>}
            <button className="tbtn rip" onClick={() => setDlg(null)}>Cancel</button>
            <button className="tbtn rip" onClick={() => {
              const url = /^https?:\/\//i.test(dlg.url.trim()) ? dlg.url.trim() : 'https://' + dlg.url.trim();
              if (dlg.url.trim()) saveShortcut({ id: dlg.id, title: dlg.title.trim() || dlg.url.trim(), url });
              setDlg(null);
            }}>Save</button>
          </>
        )}
      >
        {dlg && (
          <>
            <input className="fld" placeholder="Name" value={dlg.title} onChange={(e) => setDlg({ ...dlg, title: e.target.value })} />
            <input className="fld" placeholder="URL" inputMode="url" value={dlg.url} onChange={(e) => setDlg({ ...dlg, url: e.target.value })} />
          </>
        )}
      </Dialog>
    </div>
  );
});
