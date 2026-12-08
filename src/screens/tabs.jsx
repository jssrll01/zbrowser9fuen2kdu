import { memo, useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/Icons.jsx';
import { Favicon, IconBtn, Popup, PItem, Dialog, useBack, useLongPress } from '../components/Ui.jsx';
import { CheckBox, Empty } from '../components/Ctl.jsx';
import { useStore } from '../lib/store.js';
import { openTab, switchTab, closeTab, closeAllTabs, go, openOverlay, toggleBookmark, togglePin, duplicateTab, moveTab, toast } from '../lib/engine.js';
import { createGroup, newGroupTab, ungroup, renameGroup, addToGroup, removeFromGroup, closeGroup } from '../lib/actions.js';
import { shortHost, ago, displayUrl } from '../lib/url.js';

const COL = ['#1a73e8', '#d93025', '#188038', '#e37400', '#9334e6', '#d01884', '#007b83'];
const ttl = (t) => t.title || (t.url ? shortHost(t.url) : 'New tab');

const TabCard = memo(function TabCard({ t, thumb, active, selecting, picked, closing, color, i, onOpen, onClose, onLong }) {
  const lp = useLongPress(() => onLong(t));
  return (
    <div className={'tcard' + (active ? ' act' : '') + (closing ? ' closing' : '') + (picked ? ' picked' : '')} style={{ '--i': i }} onClick={() => onOpen(t)} {...lp}>
      <div className="tc-h">
        {color && <i className="gdot" style={{ background: color }} />}
        <Favicon url={t.url} src={t.favicon} size={16} />
        {t.pinned && <Icon name="pin" size={13} />}
        <span className="tc-t">{ttl(t)}</span>
        {selecting ? <CheckBox on={picked} small /> : (
          <button className="ibtn sm rip" aria-label="Close tab" onClick={(e) => { e.stopPropagation(); onClose(t); }}><Icon name="close" size={18} /></button>
        )}
      </div>
      <div className="tc-b">
        {thumb ? <img src={thumb} alt="" draggable="false" /> : <div className="tc-ph">{t.url ? <Favicon url={t.url} src={t.favicon} size={36} /> : <Icon name="search" size={32} />}</div>}
      </div>
    </div>
  );
});

const GroupCard = memo(function GroupCard({ g, ts, color, i, onOpen, onMenu }) {
  const up = Math.max(...ts.map((t) => t.active || 0));
  return (
    <div className="gcard" style={{ '--i': i }} onClick={() => onOpen(g.id)}>
      <div className="g4">
        {[0, 1, 2, 3].map((k) => (
          <span key={k}>{ts[k] ? (k === 3 && ts.length > 4 ? <b>+{ts.length - 3}</b> : <Favicon url={ts[k].url} src={ts[k].favicon} size={22} />) : null}</span>
        ))}
      </div>
      <div className="gh">
        <i className="gdot" style={{ background: color }} />
        <span className="gt">{g.name || 'Unnamed group'}</span>
        <button className="ibtn sm rip" aria-label="More" onClick={(e) => { e.stopPropagation(); onMenu(g); }}><Icon name="more" size={20} /></button>
      </div>
      <div className="gs">{ts.length} {ts.length === 1 ? 'tab' : 'tabs'}</div>
      <div className="gs">Updated {ago(up)}</div>
    </div>
  );
});

export default function Tabs() {
  const tabs = useStore((s) => s.tabs);
  const groups = useStore((s) => s.groups);
  const thumbs = useStore((s) => s.thumbs);
  const activeId = useStore((s) => s.activeId);
  const days = useStore((s) => s.settings.inactiveDays);
  const history = useStore((s) => s.history);
  const cur = tabs.find((t) => t.id === activeId);
  const [inc, setInc] = useState(!!(cur && cur.incognito));
  const [view, setView] = useState('tabs');
  const [openG, setOpenG] = useState(null);
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const [sel, setSel] = useState(null);
  const [menu, setMenu] = useState(false);
  const [leave, setLeave] = useState(false);
  const [closing, setClosing] = useState([]);
  const [ctx, setCtx] = useState(null);
  const [gmenu, setGmenu] = useState(null);
  const [pick, setPick] = useState(null);
  const [ren, setRen] = useState(null);

  const searching = focus || !!q;
  const mine = useMemo(() => tabs.filter((t) => t.incognito === inc), [tabs, inc]);
  const gl = useMemo(() => groups.map((g) => ({ g, ts: mine.filter((t) => t.groupId === g.id) })).filter((x) => x.ts.length), [groups, mine]);
  const shown = openG ? mine.filter((t) => t.groupId === openG) : mine;
  const limit = Date.now() - days * 864e5;
  const inactiveT = (t) => !openG && days > 0 && (t.active || 0) < limit && t.id !== activeId && !t.pinned;
  const sorted = [...shown.filter((t) => t.pinned), ...shown.filter((t) => !t.pinned)];
  const recent = sorted.filter((t) => !inactiveT(t));
  const inactive = sorted.filter(inactiveT);
  const gname = (groups.find((g) => g.id === openG) || {}).name || '';
  const gcol = (id) => COL[Math.max(0, groups.findIndex((g) => g.id === id)) % COL.length];

  useBack(!!(openG || sel || searching), () => {
    if (sel) setSel(null);
    else if (searching) { setQ(''); setFocus(false); }
    else setOpenG(null);
  });
  useEffect(() => { if (openG && !shown.length) setOpenG(null); }, [openG, shown.length]);

  const open = (t) => {
    if (sel) { setSel((s) => (s.includes(t.id) ? s.filter((x) => x !== t.id) : [...s, t.id])); return; }
    setLeave(true);
    setTimeout(() => switchTab(t.id), 170);
  };
  const close = (t) => {
    setClosing((c) => [...c, t.id]);
    setTimeout(() => { closeTab(t.id); setClosing((c) => c.filter((x) => x !== t.id)); }, 180);
  };
  const newTab = () => openTab({ incognito: inc, groupId: openG });

  const cards = (list, base = 0) => list.map((t, k) => (
    <TabCard key={t.id} t={t} thumb={inc ? '' : thumbs[t.id]} active={t.id === activeId} selecting={!!sel}
      picked={!!sel && sel.includes(t.id)} closing={closing.includes(t.id)}
      color={view === 'tabs' && !openG && t.groupId ? gcol(t.groupId) : null} i={Math.min(base + k, 10)}
      onOpen={open} onClose={close} onLong={setCtx} />
  ));

  const ql = q.trim().toLowerCase();
  const res = tabs.filter((t) => t.incognito === inc && (!ql || (ttl(t) + ' ' + t.url).toLowerCase().includes(ql))).sort((a, b) => (b.active || 0) - (a.active || 0));
  const hres = ql && !inc ? history.filter((h) => (h.title + ' ' + h.url).toLowerCase().includes(ql)).slice(0, 8) : [];
  const c = ctx && tabs.find((t) => t.id === ctx.id);

  const selClose = () => { sel.forEach((id) => closeTab(id, { silent: true })); toast('Closed ' + sel.length + (sel.length === 1 ? ' tab' : ' tabs')); setSel(null); };
  const selGroup = () => { createGroup(sel); setSel(null); setView('groups'); toast('Tabs grouped'); };
  const selMark = () => {
    const bm = new Set(useStore.getState ? [] : []);
    tabs.filter((t) => sel.includes(t.id) && t.url).forEach((t) => { if (!bm.has(t.url)) toggleBookmark(t); });
    setSel(null);
    toast('Bookmarks added');
  };

  return (
    <div className={'screen tsw' + (inc ? ' inc' : '') + (leave ? ' leave' : '')}>
      {sel ? (
        <div className="ts-top"><IconBtn icon="close" label="Cancel" onClick={() => setSel(null)} /><h2 className="ts-h">{sel.length ? sel.length + ' selected' : 'Select tabs'}</h2></div>
      ) : openG ? (
        <div className="ts-top">
          <IconBtn icon="back" label="Back" onClick={() => setOpenG(null)} />
          <button className="ts-h gn" onClick={() => setRen({ id: openG, name: gname })}>{gname || 'Unnamed group'}</button>
          <IconBtn icon="add" label="New tab in group" onClick={newTab} />
          <IconBtn icon="more" label="More" onClick={() => setGmenu(groups.find((g) => g.id === openG))} />
        </div>
      ) : (
        <div className="ts-top">
          <button className="plus rip press" aria-label="New tab" onClick={newTab}><Icon name="add" /></button>
          <div className="seg">
            <i style={{ transform: 'translateX(' + (view === 'tabs' ? 0 : 100) + '%)' }} />
            <button aria-label="Tabs" onClick={() => setView('tabs')}><span className="tc-box">{mine.length}</span></button>
            <button aria-label="Tab groups" onClick={() => setView('groups')}><Icon name="group" size={22} />{gl.length > 0 && <b className="badge">{gl.length}</b>}</button>
          </div>
          <IconBtn icon="incognito" label="Incognito tabs" className={inc ? 'on' : ''} onClick={() => { setInc((v) => !v); setOpenG(null); }} />
          <IconBtn icon="more" label="More" onClick={() => setMenu(true)} />
        </div>
      )}

      {!sel && !openG && (
        <div className="ts-search">
          <Icon name="search" />
          <input value={q} placeholder="Search your tabs" onFocus={() => setFocus(true)} onChange={(e) => setQ(e.target.value)} />
          {searching && <button className="ibtn sm rip" aria-label="Clear" onClick={() => { setQ(''); setFocus(false); }}><Icon name="close" size={20} /></button>}
        </div>
      )}

      <div className="ts-body">
        {searching && !openG ? (
          <>
            <div className="osec">{ql ? 'Tabs' : 'Last open tabs'}</div>
            {res.length ? (
              <div className="ocard">
                {res.map((t, i) => (
                  <div key={t.id} className="orow rip" style={{ '--i': Math.min(i, 9) }} onClick={() => open(t)}>
                    <Favicon url={t.url} src={t.favicon} size={22} />
                    <div className="ot"><div className="o1">{ttl(t)}</div><div className="o2">{t.url ? displayUrl(t.url) : 'New tab'} · {ago(t.active || Date.now())}</div></div>
                  </div>
                ))}
              </div>
            ) : <Empty icon="search" text="No matching tabs" />}
            {hres.length > 0 && (
              <>
                <div className="osec">History</div>
                <div className="ocard">
                  {hres.map((h, i) => (
                    <div key={h.id} className="orow rip" style={{ '--i': i }} onClick={() => openTab({ url: h.url })}>
                      <Favicon url={h.url} size={22} />
                      <div className="ot"><div className="o1">{h.title || h.url}</div><div className="o2">{displayUrl(h.url)}</div></div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        ) : view === 'groups' && !openG ? (
          gl.length ? (
            <div className="tgrid">{gl.map((x, i) => <GroupCard key={x.g.id} g={x.g} ts={x.ts} color={gcol(x.g.id)} i={Math.min(i, 10)} onOpen={setOpenG} onMenu={setGmenu} />)}</div>
          ) : <Empty icon="group" text="Tab groups you create will appear here" />
        ) : mine.length === 0 ? (
          <Empty icon={inc ? 'incognito' : 'tabsGrid'} text={inc ? 'No Incognito tabs' : 'No tabs'} />
        ) : (
          <>
            {recent.length > 0 && <div className="tgrid">{cards(recent)}</div>}
            {inactive.length > 0 && (
              <>
                <div className="osec">Inactive tabs · not viewed for {days} days</div>
                <div className="tgrid">{cards(inactive, recent.length)}</div>
              </>
            )}
          </>
        )}
      </div>

      {sel && (
        <div className="selbar">
          <button className="tbtn rip" disabled={!sel.length} onClick={selClose}>Close</button>
          <button className="tbtn rip" disabled={!sel.length} onClick={selGroup}>Group</button>
          <button className="tbtn rip" disabled={!sel.length} onClick={selMark}>Bookmark</button>
        </div>
      )}

      <Popup open={menu} onClose={() => setMenu(false)} origin="top right" style={{ right: 8, top: 'calc(var(--sat) + 56px)' }}>
        <PItem icon="add" label="New tab" onClick={() => { setMenu(false); openTab({ incognito: false }); }} />
        <PItem icon="incognito" label="New Incognito tab" onClick={() => { setMenu(false); openTab({ incognito: true }); }} />
        <PItem icon="group" label="New tab group" onClick={() => { setMenu(false); newGroupTab(inc); }} />
        <div className="pdiv" />
        <PItem icon="close" label="Close all tabs" onClick={() => { setMenu(false); closeAllTabs(inc); toast('All tabs closed'); }} />
        <PItem icon="select" label="Select tabs" onClick={() => { setMenu(false); setSel([]); }} />
        <PItem icon="trash" label="Delete browsing data" onClick={() => { setMenu(false); openOverlay('DeleteData'); }} />
        <PItem icon="settings" label="Settings" onClick={() => { setMenu(false); go('settings'); }} />
      </Popup>

      <Popup open={!!c} onClose={() => setCtx(null)} style={{ left: '50%', top: '34%', marginLeft: -110, width: 220 }}>
        {c && (
          <>
            <PItem icon="pin" label={c.pinned ? 'Unpin tab' : 'Pin tab'} onClick={() => { togglePin(c.id); setCtx(null); }} />
            <PItem icon="copy" label="Duplicate tab" onClick={() => { duplicateTab(c.id); setCtx(null); }} />
            <PItem icon="group" label="Add to group" onClick={() => { setPick(c.id); setCtx(null); }} />
            {c.groupId && <PItem icon="close" label="Remove from group" onClick={() => { removeFromGroup(c.id); setCtx(null); }} />}
            <PItem icon="back" label="Move earlier" onClick={() => { const i = tabs.findIndex((t) => t.id === c.id); if (i > 0) moveTab(i, i - 1); setCtx(null); }} />
            <PItem icon="forward" label="Move later" onClick={() => { const i = tabs.findIndex((t) => t.id === c.id); if (i < tabs.length - 1) moveTab(i, i + 1); setCtx(null); }} />
            <PItem icon="trash" label="Close tab" onClick={() => { const t = c; setCtx(null); close(t); }} />
          </>
        )}
      </Popup>

      <Popup open={!!gmenu} onClose={() => setGmenu(null)} style={{ left: '50%', top: '38%', marginLeft: -100, width: 200 }}>
        {gmenu && (
          <>
            <PItem icon="edit" label="Rename group" onClick={() => { setRen({ id: gmenu.id, name: gmenu.name || '' }); setGmenu(null); }} />
            <PItem icon="group" label="Ungroup tabs" onClick={() => { ungroup(gmenu.id); setGmenu(null); setOpenG(null); }} />
            <PItem icon="close" label="Close group" onClick={() => { closeGroup(gmenu.id); setGmenu(null); setOpenG(null); }} />
          </>
        )}
      </Popup>

      <Dialog open={!!pick} onClose={() => setPick(null)} title="Add to group" actions={<button className="tbtn rip" onClick={() => setPick(null)}>Cancel</button>}>
        {gl.map((x) => (
          <button key={x.g.id} className="pitem rip" onClick={() => { addToGroup(pick, x.g.id); setPick(null); }}>
            <i className="gdot" style={{ background: gcol(x.g.id) }} /><span>{x.g.name || 'Unnamed group'} · {x.ts.length}</span>
          </button>
        ))}
        <button className="pitem rip" onClick={() => { createGroup([pick]); setPick(null); }}><Icon name="add" /><span>New group</span></button>
      </Dialog>

      <Dialog
        open={!!ren} onClose={() => setRen(null)} title="Group name"
        actions={ren && (<><button className="tbtn rip" onClick={() => setRen(null)}>Cancel</button><button className="tbtn rip" onClick={() => { renameGroup(ren.id, ren.name.trim()); setRen(null); }}>Save</button></>)}
      >
        {ren && <input className="fld" autoFocus placeholder="Name" value={ren.name} onChange={(e) => setRen({ ...ren, name: e.target.value })} />}
      </Dialog>
    </div>
  );
}
