import { App as CapApp } from '@capacitor/app';
import { zw, onZ, isNative } from './zwebview.js';
import { getState, set, newTabObj, uid, subscribe } from './store.js';
import { toUrl, looksLikeUrl } from './url.js';
import { hasScreen, hasOverlay } from '../registry.js';

const created = new Set();
const backStack = [];
let inited = false;

/* ---------- helpers ---------- */
export const patchTab = (id, p) => set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, ...p } : t)) }));
export const getTab = (id) => getState().tabs.find((t) => t.id === id);
export const activeTab = () => { const s = getState(); return s.tabs.find((t) => t.id === s.activeId) || s.tabs[0]; };
export const isCreated = (id) => created.has(id);

export function toast(text, label, onAction) { set({ toast: { id: uid(), text, label, onAction } }); }
export function dismissToast() { set({ toast: null }); }

/* ---------- screens ---------- */
export function go(name, params = {}) {
  if (!hasScreen(name)) { toast('This screen arrives with the Phase 2 paste'); return; }
  set((s) => ({ nav: [...s.nav, name], params: { ...s.params, [name]: params } }));
}
export function goBackScreen() { set((s) => ({ nav: s.nav.length > 1 ? s.nav.slice(0, -1) : s.nav })); }
export function goBrowser() { set({ nav: ['browser'], overlay: null }); }
export function openOverlay(name, params = {}) {
  if (!hasOverlay(name)) { toast('This menu arrives with the Phase 2 paste'); return; }
  set({ overlay: { name, params } });
}
export function closeOverlay() { set({ overlay: null }); }
export function pushBack(fn) {
  backStack.push(fn);
  return () => { const i = backStack.indexOf(fn); if (i >= 0) backStack.splice(i, 1); };
}

/* ---------- native tab lifecycle ---------- */
export async function ensureNative(t) {
  if (!t || !t.url || created.has(t.id)) return;
  created.add(t.id);
  try { await zw.createTab({ tabId: t.id, url: t.url, incognito: t.incognito, desktop: t.desktop }); }
  catch (e) { created.delete(t.id); }
}

export function openTab({ url = '', incognito = false, background = false, groupId = null } = {}) {
  const t = newTabObj({ url, incognito, groupId, desktop: getState().settings.desktopSite });
  set((s) => ({ tabs: [...s.tabs, t], activeId: background ? s.activeId : t.id, nav: background ? s.nav : ['browser'], overlay: background ? s.overlay : null }));
  if (url) ensureNative(t);
  return t.id;
}

export function switchTab(id) {
  const t = getTab(id);
  if (!t) return;
  set({ activeId: id, nav: ['browser'], overlay: null });
  patchTab(id, { active: Date.now() });
}

const pruneGroups = (groups, tabs) => groups.filter((g) => tabs.some((t) => t.groupId === g.id));

export function closeTab(id, opts = {}) {
  const s = getState();
  const idx = s.tabs.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const t = s.tabs[idx];
  let tabs = s.tabs.filter((x) => x.id !== id);
  let activeId = s.activeId;
  if (created.has(id)) { created.delete(id); zw.closeTab({ tabId: id }); }
  if (!tabs.length) { const nt = newTabObj(); tabs = [nt]; activeId = nt.id; }
  else if (id === s.activeId) {
    const same = tabs.filter((x) => x.incognito === t.incognito);
    const pool = same.length ? same : tabs;
    activeId = pool[Math.min(idx, pool.length - 1)].id;
  }
  const closed = t.incognito || opts.noUndo ? s.closed : [{ tab: { ...t, loading: false, error: null }, index: idx }, ...s.closed].slice(0, 20);
  const thumbs = { ...s.thumbs };
  delete thumbs[id];
  set({ tabs, activeId, closed, thumbs, groups: pruneGroups(s.groups, tabs) });
  if (!opts.silent && !t.incognito) toast('Closed ' + (t.title || 'New tab'), 'Undo', undoClose);
}

export function undoClose() {
  const s = getState();
  const c = s.closed[0];
  if (!c) return;
  set((st) => {
    const tabs = st.tabs.slice();
    tabs.splice(Math.min(c.index, tabs.length), 0, c.tab);
    return { tabs, closed: st.closed.slice(1) };
  });
}

export function closeAllTabs(incognito) {
  const s = getState();
  s.tabs.filter((t) => t.incognito === !!incognito).forEach((t) => { if (created.has(t.id)) { created.delete(t.id); zw.closeTab({ tabId: t.id }); } });
  let tabs = s.tabs.filter((t) => t.incognito !== !!incognito);
  if (!tabs.length) tabs = [newTabObj()];
  const activeId = tabs.find((t) => t.id === s.activeId) ? s.activeId : tabs[0].id;
  set({ tabs, activeId, closed: [], groups: pruneGroups(s.groups, tabs) });
}

export const togglePin = (id) => { const t = getTab(id); if (t) patchTab(id, { pinned: !t.pinned }); };
export function duplicateTab(id) {
  const t = getTab(id);
  if (t) openTab({ url: t.url, incognito: t.incognito, groupId: t.groupId, background: true });
}
export function moveTab(from, to) {
  set((s) => {
    const tabs = s.tabs.slice();
    const [m] = tabs.splice(from, 1);
    tabs.splice(to, 0, m);
    return { tabs };
  });
}

/* ---------- navigation ---------- */
export function addSearch(q) {
  set((s) => ({ searchHistory: [q, ...s.searchHistory.filter((x) => x !== q)].slice(0, 50) }));
}
export async function navigate(id, input) {
  const s = getState();
  const t = getTab(id);
  if (!t) return;
  const url = toUrl(input, s.settings.searchEngine);
  if (!url) return;
  if (!looksLikeUrl(input) && !t.incognito) addSearch(String(input).trim());
  const nt = { ...t, url, title: '', favicon: '', error: null, loading: true, fromNtp: t.url ? t.fromNtp : true };
  patchTab(id, { url, title: '', favicon: '', error: null, loading: true, fromNtp: nt.fromNtp });
  if (created.has(id)) zw.loadUrl({ tabId: id, url });
  else await ensureNative(nt);
}
export function reloadTab(id) {
  const t = getTab(id);
  if (!t) return;
  const url = (t.error && t.error.url) || t.url;
  patchTab(id, { error: null, loading: true });
  if (created.has(id)) zw.loadUrl({ tabId: id, url });
  else ensureNative({ ...t, url });
}
export const stopTab = (id) => { patchTab(id, { loading: false }); zw.stop({ tabId: id }); };
export function backToNtp(id) {
  patchTab(id, { url: '', title: '', favicon: '', error: null, loading: false, canBack: false, canForward: false, fromNtp: false });
  if (created.has(id)) { created.delete(id); zw.closeTab({ tabId: id }); }
}
export function goBackTab(id) {
  const t = getTab(id);
  if (!t) return;
  if (t.canBack) zw.goBack({ tabId: id });
  else if (t.fromNtp) backToNtp(id);
}
export const goForwardTab = (id) => { const t = getTab(id); if (t && t.canForward) zw.goForward({ tabId: id }); };
export function goHome(id) {
  const s = getState();
  const t = getTab(id);
  if (!t || !t.url) return;
  if (s.settings.homepage && s.settings.homepageUrl) navigate(id, s.settings.homepageUrl);
  else backToNtp(id);
}

/* ---------- misc actions ---------- */
export async function captureThumb(id, wait = 300) {
  const t = getTab(id);
  if (!t || !t.url || t.incognito || t.error || !created.has(id)) return;
  try {
    const r = await Promise.race([zw.captureThumbnail({ tabId: id }), new Promise((res) => setTimeout(() => res(null), wait))]);
    if (r && r.data) setThumb(id, 'data:image/jpeg;base64,' + r.data);
  } catch (e) { /* ignore */ }
}
function setThumb(id, data) {
  set((s) => {
    const th = { ...s.thumbs };
    delete th[id];
    th[id] = data;
    let keys = Object.keys(th);
    let total = keys.reduce((n, k) => n + th[k].length, 0);
    while (total > 1200000 && keys.length > 1) { total -= th[keys[0]].length; delete th[keys[0]]; keys = keys.slice(1); }
    return { thumbs: th };
  });
}
export async function showTabs() { await captureThumb(getState().activeId, 220); go('tabs'); }

export function toggleBookmark(t) {
  if (!t || !t.url) return;
  const s = getState();
  const ex = s.bookmarks.find((b) => b.url === t.url);
  if (ex) { set({ bookmarks: s.bookmarks.filter((b) => b.id !== ex.id) }); toast('Bookmark removed'); }
  else { set({ bookmarks: [{ id: uid(), url: t.url, title: t.title || t.url, ts: Date.now() }, ...s.bookmarks] }); toast('Bookmark added'); }
}
export function saveShortcut(sc) {
  set((s) => ({ shortcuts: sc.id ? s.shortcuts.map((x) => (x.id === sc.id ? { ...x, ...sc } : x)) : [...s.shortcuts, { ...sc, id: uid() }] }));
}
export const removeShortcut = (id) => set((s) => ({ shortcuts: s.shortcuts.filter((x) => x.id !== id) }));

export function toggleAddressBar() {
  const top = getState().settings.addressBar === 'top';
  set((s) => ({ settings: { ...s.settings, addressBar: top ? 'bottom' : 'top' } }));
  if (navigator.vibrate) navigator.vibrate(12);
  toast('Address bar moved to the ' + (top ? 'bottom' : 'top'));
}
export function voiceSearch() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast("Voice search isn't available on this device"); return; }
  try {
    const r = new SR();
    r.lang = 'en-US';
    r.onresult = (e) => { goBrowser(); navigate(getState().activeId, e.results[0][0].transcript); };
    r.onerror = () => toast("Couldn't hear anything");
    r.start();
  } catch (e) { toast("Voice search isn't available on this device"); }
}
export function openLens() { goBrowser(); navigate(getState().activeId, 'https://lens.google.com/'); }

let lastBounds = '';
export function reportBounds(r) {
  if (r.width < 2 || r.height < 2) return;
  const b = { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) };
  const k = JSON.stringify(b);
  if (k === lastBounds) return;
  lastBounds = k;
  zw.setBounds(b);
}

/* ---------- back button ---------- */
export function handleBack() {
  if (backStack.length) { backStack[backStack.length - 1](); return; }
  const s = getState();
  if (s.overlay) { set({ overlay: null }); return; }
  if (s.nav.length > 1) { goBackScreen(); return; }
  if (s.find) { set({ find: null }); zw.findInPage({ tabId: s.activeId, query: '' }); return; }
  const t = activeTab();
  if (t && t.url) {
    if (t.canBack) { zw.goBack({ tabId: t.id }); return; }
    if (t.fromNtp) { backToNtp(t.id); return; }
  }
  if (s.tabs.length > 1) { closeTab(t.id); return; }
  if (isNative) CapApp.exitApp();
}

/* ---------- history / downloads ---------- */
function addHistory(url, title) {
  if (!/^https?:/i.test(url || '')) return;
  set((s) => {
    const h = s.history, top = h[0];
    if (top && top.url === url) return { history: [{ ...top, title: title || top.title, ts: Date.now() }, ...h.slice(1)] };
    return { history: [{ id: uid(), url, title: title || url, ts: Date.now() }, ...h].slice(0, 2000) };
  });
}

/* ---------- init ---------- */
const lastProg = {};
function setProg(id, p) {
  const n = Date.now();
  if (p > 0 && p < 1 && n - (lastProg[id] || 0) < 90) return;
  lastProg[id] = n;
  set((s) => ({ prog: { ...s.prog, [id]: p } }));
}

let visKey = '', visTimer = null;
function computeVis() {
  const s = getState();
  const t = s.tabs.find((x) => x.id === s.activeId);
  const show = s.nav[s.nav.length - 1] === 'browser' && !s.overlay && !!t && !!t.url && !t.error;
  return (show ? '1' : '0') + ':' + s.activeId;
}
function applyVisibility(show) {
  clearTimeout(visTimer);
  if (!show) { zw.hide(); return; }
  visTimer = setTimeout(async () => {
    const t = activeTab();
    if (!t || !t.url) return;
    await ensureNative(t);
    await zw.switchTab({ tabId: t.id });
    zw.show();
  }, 160);
}

let polKey = '';
function applyPolicy() {
  const s = getState().settings;
  const p = { javascript: s.javascript !== false, thirdPartyCookies: s.thirdPartyCookies !== 'block', dnt: !!s.dnt, location: s.location, camera: s.camera, microphone: s.microphone };
  const k = JSON.stringify(p);
  if (k === polKey) return;
  polKey = k;
  zw.setPolicy(p);
}

export function initEngine() {
  if (inited) return;
  inited = true;
  onZ('pageStarted', ({ tabId, url }) => {
    if (!url || url === 'about:blank') return;
    patchTab(tabId, { url, loading: true, error: null });
    setProg(tabId, 0.08);
  });
  onZ('progress', ({ tabId, progress }) => setProg(tabId, progress));
  onZ('pageFinished', ({ tabId, url, title }) => {
    patchTab(tabId, { loading: false });
    setProg(tabId, 1);
    setTimeout(() => setProg(tabId, 0), 250);
    const t = getTab(tabId);
    if (t && !t.incognito) addHistory(url, title || t.title);
    setTimeout(() => { if (getState().activeId === tabId && computeVis().startsWith('1')) captureThumb(tabId); }, 1400);
  });
  onZ('titleChanged', ({ tabId, title }) => {
    patchTab(tabId, { title });
    const t = getTab(tabId);
    if (t && !t.incognito) set((s) => ({ history: s.history.map((h, i) => (i === 0 && h.url === t.url ? { ...h, title } : h)) }));
  });
  onZ('urlChanged', ({ tabId, url }) => { if (url && url !== 'about:blank') patchTab(tabId, { url }); });
  onZ('faviconReceived', ({ tabId, data }) => { if (data) patchTab(tabId, { favicon: 'data:image/png;base64,' + data }); });
  onZ('navState', ({ tabId, canGoBack, canGoForward }) => patchTab(tabId, { canBack: canGoBack, canForward: canGoForward }));
  onZ('sslState', ({ tabId, state }) => patchTab(tabId, { ssl: state }));
  onZ('loadError', ({ tabId, url, code, description }) => { patchTab(tabId, { error: { code, description, url }, loading: false }); setProg(tabId, 0); });
  onZ('downloadStarted', (d) => {
    set((s) => ({ downloads: [{ id: uid(), url: d.url, name: d.name, mime: d.mime, ts: Date.now() }, ...s.downloads].slice(0, 300) }));
    toast('Downloading ' + d.name);
  });
  onZ('downloadFailed', () => toast("Download couldn't start"));
  onZ('newWindow', ({ url, incognito }) => openTab({ url, incognito: !!incognito }));
  onZ('findResult', (r) => set((s) => ({ find: { ...(s.find || {}), active: r.active, total: r.total } })));

  if (isNative) CapApp.addListener('backButton', handleBack);
  else window.addEventListener('keydown', (e) => { if (e.key === 'Escape') handleBack(); });

  subscribe(() => {
    const k = computeVis();
    if (k !== visKey) { visKey = k; applyVisibility(k.startsWith('1')); }
    applyPolicy();
  });
  applyPolicy();
  visKey = computeVis();
  applyVisibility(visKey.startsWith('1'));
}
