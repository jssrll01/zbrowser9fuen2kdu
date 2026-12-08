import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons.jsx';
import { Favicon, IconBtn, Popup, PItem, Dialog, useBack } from '../components/Ui.jsx';
import { Head, Empty } from '../components/Ctl.jsx';
import { useStore, set } from '../lib/store.js';
import { goBackScreen, goBrowser, navigate, openTab, toast } from '../lib/engine.js';
import { displayUrl } from '../lib/url.js';

export default function Bookmarks() {
  const bms = useStore((s) => s.bookmarks);
  const activeId = useStore((s) => s.activeId);
  const [q, setQ] = useState('');
  const [find, setFind] = useState(false);
  const [menu, setMenu] = useState(null);
  const [edit, setEdit] = useState(null);
  useBack(find, () => { setFind(false); setQ(''); });
  const list = useMemo(() => {
    const v = q.trim().toLowerCase();
    return v ? bms.filter((b) => (b.title + ' ' + b.url).toLowerCase().includes(v)) : bms;
  }, [bms, q]);
  return (
    <div className="screen">
      <Head title="Bookmarks" onBack={goBackScreen}><IconBtn icon="search" label="Search bookmarks" onClick={() => setFind(true)} /></Head>
      {find && (
        <div className="ts-search"><Icon name="search" /><input autoFocus value={q} placeholder="Search bookmarks" onChange={(e) => setQ(e.target.value)} />
          <button className="ibtn sm rip" aria-label="Close" onClick={() => { setFind(false); setQ(''); }}><Icon name="close" size={20} /></button></div>
      )}
      <div className="sbody">
        {!list.length ? <Empty icon="starOutline" text={q ? 'No matching bookmarks' : 'Bookmarks you add will appear here'} /> : (
          <>
            <div className="osec">Mobile bookmarks</div>
            <div className="ocard">
              {list.map((b, i) => (
                <div key={b.id} className="orow rip" style={{ '--i': Math.min(i, 9) }} onClick={() => { goBrowser(); navigate(activeId, b.url); }}>
                  <Favicon url={b.url} size={22} />
                  <div className="ot"><div className="o1">{b.title}</div><div className="o2">{displayUrl(b.url)}</div></div>
                  <button className="ibtn rip" aria-label="More" onClick={(e) => { e.stopPropagation(); setMenu(b); }}><Icon name="more" size={20} /></button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <Popup open={!!menu} onClose={() => setMenu(null)} style={{ left: '50%', top: '36%', marginLeft: -100, width: 200 }}>
        {menu && (
          <>
            <PItem icon="add" label="Open in new tab" onClick={() => { const u = menu.url; setMenu(null); openTab({ url: u }); }} />
            <PItem icon="edit" label="Edit" onClick={() => { setEdit({ ...menu }); setMenu(null); }} />
            <PItem icon="trash" label="Delete" onClick={() => { const id = menu.id; setMenu(null); set((s) => ({ bookmarks: s.bookmarks.filter((x) => x.id !== id) })); toast('Bookmark deleted'); }} />
          </>
        )}
      </Popup>
      <Dialog
        open={!!edit} onClose={() => setEdit(null)} title="Edit bookmark"
        actions={edit && (<><button className="tbtn rip" onClick={() => setEdit(null)}>Cancel</button>
          <button className="tbtn rip" onClick={() => { set((s) => ({ bookmarks: s.bookmarks.map((x) => (x.id === edit.id ? { ...x, title: edit.title.trim() || x.url, url: edit.url.trim() || x.url } : x)) })); setEdit(null); }}>Save</button></>)}
      >
        {edit && (<><input className="fld" placeholder="Name" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /><input className="fld" placeholder="URL" value={edit.url} onChange={(e) => setEdit({ ...edit, url: e.target.value })} /></>)}
      </Dialog>
    </div>
  );
}
