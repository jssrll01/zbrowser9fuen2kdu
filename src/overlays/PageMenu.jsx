import { Popup, PItem, IconBtn } from '../components/Ui.jsx';
import { Icon } from '../components/Icons.jsx';
import { CheckBox } from '../components/Ctl.jsx';
import { useStore, useActiveTab, set } from '../lib/store.js';
import { zw } from '../lib/zwebview.js';
import { closeOverlay, openTab, go, goBackTab, goForwardTab, reloadTab, toggleBookmark, patchTab, openOverlay } from '../lib/engine.js';

export default function PageMenu({ ntp }) {
  const tab = useActiveTab();
  const st = useStore((s) => s.settings);
  const starred = useStore((s) => s.bookmarks.some((b) => b.url === tab.url));
  const bottom = st.bottomToolbar || st.addressBar === 'bottom';
  const style = bottom ? { right: 8, bottom: 'calc(var(--sab) + 64px)' } : { right: 8, top: 'calc(var(--sat) + 56px)' };
  const run = (f) => () => { closeOverlay(); f(); };
  const desk = () => { const on = !tab.desktop; patchTab(tab.id, { desktop: on }); zw.setDesktopMode({ tabId: tab.id, enabled: on }); };
  return (
    <Popup open onClose={closeOverlay} style={style} origin={bottom ? 'bottom right' : 'top right'}>
      {!ntp && (
        <div className="prow">
          <IconBtn icon="back" label="Back" disabled={!tab.canBack && !tab.fromNtp} onClick={run(() => goBackTab(tab.id))} />
          <IconBtn icon="forward" label="Forward" disabled={!tab.canForward} onClick={run(() => goForwardTab(tab.id))} />
          <IconBtn icon={starred ? 'star' : 'starOutline'} label="Bookmark" className={starred ? 'on' : ''} onClick={run(() => toggleBookmark(tab))} />
          <IconBtn icon="refresh" label="Refresh" onClick={run(() => reloadTab(tab.id))} />
        </div>
      )}
      <PItem icon="add" label="New tab" onClick={run(() => openTab({ incognito: tab.incognito }))} />
      <PItem icon="incognito" label="New Incognito tab" onClick={run(() => openTab({ incognito: true }))} />
      <div className="pdiv" />
      <PItem icon="history" label="History" onClick={run(() => go('history'))} />
      <PItem icon="trash" label="Delete browsing data" onClick={() => { closeOverlay(); openOverlay('DeleteData'); }} />
      <PItem icon="download" label="Downloads" onClick={run(() => go('downloads'))} />
      <PItem icon="bookmark" label="Bookmarks" onClick={run(() => go('bookmarks'))} />
      <PItem icon="tabsGrid" label="Recent tabs" onClick={run(() => go('recent'))} />
      {!ntp && (
        <>
          <div className="pdiv" />
          <PItem icon="share" label="Share…" onClick={run(() => zw.share({ text: tab.url }))} />
          <PItem icon="search" label="Find in page" onClick={run(() => set({ find: { query: '', active: 0, total: 0 } }))} />
          <button className="pitem rip" role="checkbox" aria-checked={!!tab.desktop} onClick={desk}>
            <Icon name="desktop" /><span className="grow">Desktop site</span><CheckBox on={tab.desktop} small />
          </button>
        </>
      )}
      <div className="pdiv" />
      <PItem icon="settings" label="Settings" onClick={run(() => go('settings'))} />
    </Popup>
  );
}
