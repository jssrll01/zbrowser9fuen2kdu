import { useEffect, useRef } from 'react';
import { Icon } from './Icons.jsx';
import { IconBtn } from './Ui.jsx';
import { useStore, set } from '../lib/store.js';
import { zw } from '../lib/zwebview.js';
import { openTab, voiceSearch } from '../lib/engine.js';

function FindBar() {
  const f = useStore((s) => s.find);
  const id = useStore((s) => s.activeId);
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.focus(); }, []);
  const q = f.query || '';
  const run = (v) => { set((s) => ({ find: { ...s.find, query: v } })); zw.findInPage({ tabId: id, query: v }); };
  const step = (n) => zw.findInPage({ tabId: id, query: q, next: n });
  const close = () => { zw.findInPage({ tabId: id, query: '' }); set({ find: null }); };
  return (
    <div className="findbar">
      <input ref={ref} value={q} placeholder="Find in page" onChange={(e) => run(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') step(true); }} />
      <span className="fcount">{q ? (f.total ? (f.active || 0) + 1 : 0) + '/' + (f.total || 0) : ''}</span>
      <IconBtn icon="up" label="Previous" size={22} onClick={() => step(false)} />
      <IconBtn icon="expand" label="Next" size={22} onClick={() => step(true)} />
      <IconBtn icon="close" label="Close" size={22} onClick={close} />
    </div>
  );
}
export function FindSlot() {
  const open = useStore((s) => !!(s.find && typeof s.find.query === 'string'));
  return open ? <FindBar /> : null;
}
export function ShortcutBtn({ tab }) {
  const k = useStore((s) => s.settings.toolbarShortcut);
  const M = {
    share: ['share', 'Share', () => zw.share({ text: tab.url })],
    voice: ['mic', 'Voice search', voiceSearch],
    newtab: ['add', 'New tab', () => openTab({ incognito: tab.incognito })]
  };
  const m = M[k] || M.share;
  return <IconBtn icon={m[0]} label={m[1]} onClick={m[2]} />;
}
