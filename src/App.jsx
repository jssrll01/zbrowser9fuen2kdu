import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore, useActiveTab } from './lib/store.js';
import { initEngine, reportBounds, toggleAddressBar, go, showTabs, openOverlay } from './lib/engine.js';
import { screenLoaders, overlayLoaders } from './registry.js';
import { AddressBar } from './components/AddressBar.jsx';
import { BottomBar } from './components/Toolbars.jsx';
import { Ntp } from './components/Ntp.jsx';
import { ErrorPage } from './components/ErrorPage.jsx';
import { FindSlot, ShortcutBtn } from './components/Extras.jsx';
import { Snackbar, IconBtn, TabCount } from './components/Ui.jsx';

const cache = {};
const getLazy = (kind, name) => {
  const k = kind + name;
  if (!cache[k]) {
    const loader = kind === 's' ? screenLoaders['./screens/' + name + '.jsx'] : overlayLoaders['./overlays/' + name + '.jsx'];
    cache[k] = lazy(loader);
  }
  return cache[k];
};

function useTheme() {
  const theme = useStore((s) => s.settings.theme);
  const inc = useStore((s) => { const t = s.tabs.find((x) => x.id === s.activeId); return !!(t && t.incognito); });
  const [sys, setSys] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const m = window.matchMedia('(prefers-color-scheme: dark)');
    const f = (e) => setSys(e.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  const dark = inc || theme === 'dark' || (theme === 'system' && sys);
  useLayoutEffect(() => {
    const r = document.documentElement;
    const next = dark ? 'dark' : 'light';
    if (r.dataset.theme && r.dataset.theme !== next) { r.classList.remove('themefade'); void r.offsetWidth; r.classList.add('themefade'); }
    r.dataset.theme = next;
    r.dataset.incognito = inc ? '1' : '0';
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', dark ? '#131314' : '#f9f9f9');
  }, [dark, inc]);
}

function LoadBar({ id, loading }) {
  const p = useStore((s) => s.prog[id] || 0);
  if (!loading && !p) return null;
  return <div className="loadbar"><i style={{ transform: 'scaleX(' + (p || 0.05) + ')' }} /></div>;
}

function Browser({ off }) {
  const tab = useActiveTab();
  const st = useStore((s) => s.settings);
  const count = useStore((s) => { const a = s.tabs.find((t) => t.id === s.activeId); return s.tabs.filter((t) => t.incognito === !!(a && a.incognito)).length; });
  const ref = useRef(null);
  const pos = st.addressBar;

  useLayoutEffect(() => {
    const el = ref.current;
    const send = () => reportBounds(el.getBoundingClientRect());
    send();
    const ro = new ResizeObserver(send);
    ro.observe(el);
    window.addEventListener('resize', send);
    const vv = window.visualViewport;
    if (vv) vv.addEventListener('resize', send);
    return () => { ro.disconnect(); window.removeEventListener('resize', send); if (vv) vv.removeEventListener('resize', send); };
  }, [pos, st.bottomToolbar, tab.incognito]);

  const bar = (
    <div className="abrow" key={pos}>
      <AddressBar tab={tab} engine={st.searchEngine} onOpen={() => go('omnibox', { value: tab.url })} onToggle={toggleAddressBar} />
      {!!tab.url && <ShortcutBtn tab={tab} />}
      {!st.bottomToolbar && (
        <>
          <TabCount n={count} onClick={showTabs} />
          <IconBtn icon="more" label="Menu" onClick={() => openOverlay('PageMenu', { ntp: !tab.url })} />
        </>
      )}
    </div>
  );

  return (
    <div className={'browser' + (off ? ' off' : '')}>
      {pos === 'top' && <div className="topbar">{bar}</div>}
      <FindSlot />
      <div className="content" ref={ref}>
        <LoadBar id={tab.id} loading={tab.loading} />
        {!tab.url ? <Ntp key={tab.id} tab={tab} /> : tab.error ? <ErrorPage tab={tab} /> : null}
      </div>
      <div className="bottom">
        {pos === 'bottom' && <div className="botbar-a">{bar}</div>}
        {st.bottomToolbar && <BottomBar tab={tab} count={count} />}
      </div>
    </div>
  );
}

export default function App() {
  const nav = useStore((s) => s.nav);
  const overlay = useStore((s) => s.overlay);
  const screen = nav[nav.length - 1];
  useTheme();
  useEffect(() => { initEngine(); }, []);
  const S = screen !== 'browser' ? getLazy('s', screen) : null;
  const O = overlay ? getLazy('o', overlay.name) : null;
  return (
    <>
      <Browser off={screen !== 'browser'} />
      {S && <Suspense fallback={null}><S key={screen} /></Suspense>}
      {O && <Suspense fallback={null}><O {...overlay.params} /></Suspense>}
      <Snackbar />
    </>
  );
}
