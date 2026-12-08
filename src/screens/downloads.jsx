import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons.jsx';
import { IconBtn, Popup, PItem, useBack } from '../components/Ui.jsx';
import { Head, Empty } from '../components/Ctl.jsx';
import { useStore, set } from '../lib/store.js';
import { goBackScreen, openTab, toast } from '../lib/engine.js';
import { shortHost, ago } from '../lib/url.js';

const ext = (n) => ((n || '').split('.').pop() || 'file').slice(0, 4).toUpperCase();

export default function Downloads() {
  const list0 = useStore((s) => s.downloads);
  const [q, setQ] = useState('');
  const [find, setFind] = useState(false);
  const [menu, setMenu] = useState(null);
  useBack(find, () => { setFind(false); setQ(''); });
  const list = useMemo(() => { const v = q.trim().toLowerCase(); return v ? list0.filter((d) => (d.name + d.url).toLowerCase().includes(v)) : list0; }, [list0, q]);
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('Link copied'); } catch (e) { toast("Couldn't copy the link"); } };
  return (
    <div className="screen">
      <Head title="Downloads" onBack={goBackScreen}>
        <IconBtn icon="search" label="Search downloads" onClick={() => setFind(true)} />
        {list0.length > 0 && <IconBtn icon="trash" label="Clear all" onClick={() => { set({ downloads: [] }); toast('Download list cleared'); }} />}
      </Head>
      {find && (
        <div className="ts-search"><Icon name="search" /><input autoFocus value={q} placeholder="Search downloads" onChange={(e) => setQ(e.target.value)} />
          <button className="ibtn sm rip" aria-label="Close" onClick={() => { setFind(false); setQ(''); }}><Icon name="close" size={20} /></button></div>
      )}
      <div className="sbody">
        {!list.length ? <Empty icon="download" text={q ? 'No matching downloads' : 'Files you download appear here'} /> : (
          <div className="ocard">
            {list.map((d, i) => (
              <div key={d.id} className="orow rip" style={{ '--i': Math.min(i, 9) }}>
                <span className="ext">{ext(d.name)}</span>
                <div className="ot"><div className="o1">{d.name}</div><div className="o2">{shortHost(d.url)} · {ago(d.ts)}</div></div>
                <button className="ibtn rip" aria-label="More" onClick={() => setMenu(d)}><Icon name="more" size={20} /></button>
              </div>
            ))}
          </div>
        )}
        <div className="sinfo">Files are saved to the Downloads folder on your device.</div>
      </div>
      <Popup open={!!menu} onClose={() => setMenu(null)} style={{ left: '50%', top: '36%', marginLeft: -100, width: 200 }}>
        {menu && (
          <>
            <PItem icon="download" label="Download again" onClick={() => { const u = menu.url; setMenu(null); openTab({ url: u }); }} />
            <PItem icon="copy" label="Copy link" onClick={() => { const u = menu.url; setMenu(null); copy(u); }} />
            <PItem icon="trash" label="Delete from list" onClick={() => { const id = menu.id; setMenu(null); set((s) => ({ downloads: s.downloads.filter((x) => x.id !== id) })); }} />
          </>
        )}
      </Popup>
    </div>
  );
}
