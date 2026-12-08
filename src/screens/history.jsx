import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons.jsx';
import { Favicon, IconBtn, useBack } from '../components/Ui.jsx';
import { Head, Empty } from '../components/Ctl.jsx';
import { useStore, set } from '../lib/store.js';
import { goBackScreen, goBrowser, navigate, openOverlay } from '../lib/engine.js';
import { displayUrl } from '../lib/url.js';

const FMT = { weekday: 'long', month: 'long', day: 'numeric' };
function dayLabel(ts) {
  const d = new Date(ts), n = new Date();
  const base = d.toLocaleDateString(undefined, FMT);
  if (d.toDateString() === n.toDateString()) return 'Today - ' + base;
  if (d.toDateString() === new Date(n.getTime() - 864e5).toDateString()) return 'Yesterday - ' + base;
  return base;
}

export default function History() {
  const history = useStore((s) => s.history);
  const activeId = useStore((s) => s.activeId);
  const [q, setQ] = useState('');
  const [find, setFind] = useState(false);
  const [n, setN] = useState(150);
  useBack(find, () => { setFind(false); setQ(''); });
  const list = useMemo(() => {
    const v = q.trim().toLowerCase();
    return v ? history.filter((h) => (h.title + ' ' + h.url).toLowerCase().includes(v)) : history;
  }, [history, q]);
  const groups = [];
  let last = '';
  list.slice(0, n).forEach((h) => {
    const k = dayLabel(h.ts);
    if (k !== last) { groups.push({ k, items: [] }); last = k; }
    groups[groups.length - 1].items.push(h);
  });
  return (
    <div className="screen">
      <Head title="History" onBack={goBackScreen}><IconBtn icon="search" label="Search history" onClick={() => setFind(true)} /></Head>
      {find && (
        <div className="ts-search"><Icon name="search" /><input autoFocus value={q} placeholder="Search history" onChange={(e) => setQ(e.target.value)} />
          <button className="ibtn sm rip" aria-label="Close" onClick={() => { setFind(false); setQ(''); }}><Icon name="close" size={20} /></button></div>
      )}
      <div className="sbody">
        <div className="srow rip" onClick={() => openOverlay('DeleteData')}><Icon name="trash" className="si" /><div className="st"><b>Delete browsing data…</b></div></div>
        {!list.length && <Empty icon="history" text={q ? 'No matching history' : 'Your history will appear here'} />}
        {groups.map((g) => (
          <div key={g.k}>
            <div className="osec">{g.k}</div>
            <div className="ocard">
              {g.items.map((h, i) => (
                <div key={h.id} className="orow rip" style={{ '--i': Math.min(i, 9) }} onClick={() => { goBrowser(); navigate(activeId, h.url); }}>
                  <Favicon url={h.url} size={22} />
                  <div className="ot"><div className="o1">{h.title || h.url}</div><div className="o2">{displayUrl(h.url)}</div></div>
                  <button className="ibtn rip" aria-label="Remove" onClick={(e) => { e.stopPropagation(); set((s) => ({ history: s.history.filter((x) => x.id !== h.id) })); }}><Icon name="close" size={20} /></button>
                </div>
              ))}
            </div>
          </div>
        ))}
        {list.length > n && <button className="tbtn rip more-btn" onClick={() => setN((x) => x + 150)}>Show more</button>}
      </div>
    </div>
  );
}
