import { useSyncExternalStore } from 'react';

const P = 'zb:';
export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

export const DEFAULTS = {
  searchEngine: 'google', addressBar: 'top', bottomToolbar: true, theme: 'system', toolbarShortcut: 'share',
  homepage: true, homepageUrl: '', javascript: true, thirdPartyCookies: 'allow', dnt: false, preload: 'standard',
  lockIncognito: false, safeBrowsing: 'standard', breachWarn: true, httpsMode: 'warn', secureDns: 'off',
  jsOptimise: 'faster', paymentMethods: true, inactiveDays: 21, autoOpenGroups: false, desktopSite: false,
  textScale: 100, forceZoom: false, language: 'English (United States)', translate: true,
  location: 'block', camera: 'ask', microphone: 'ask', notifications: 'ask', embedded: 'ask', motion: 'allow',
  nfc: 'ask', usb: 'ask', serial: 'ask', hid: 'ask', fileEditing: 'ask', clipboard: 'ask', vr: 'ask', ar: 'ask',
  deviceUse: 'ask', windowMgmt: 'ask', askDownload: false, profileName: 'Guest'
};

const DEFAULT_SHORTCUTS = [
  { id: 's1', title: 'Google', url: 'https://www.google.com' },
  { id: 's2', title: 'YouTube', url: 'https://www.youtube.com' },
  { id: 's3', title: 'Wikipedia', url: 'https://www.wikipedia.org' },
  { id: 's4', title: 'GitHub', url: 'https://github.com' },
  { id: 's5', title: 'Reddit', url: 'https://www.reddit.com' }
];

export const newTabObj = (o = {}) => ({
  id: uid(), url: '', title: '', favicon: '', incognito: false, pinned: false, groupId: null, desktop: false,
  loading: false, ssl: 'none', canBack: false, canForward: false, error: null, fromNtp: false,
  created: Date.now(), active: Date.now(), ...o
});

const read = (k, d) => { try { const v = localStorage.getItem(P + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const PERSIST = ['tabs', 'activeId', 'groups', 'history', 'bookmarks', 'shortcuts', 'searchHistory', 'downloads', 'settings', 'thumbs'];

function initial() {
  let tabs = read('tabs', []).filter((t) => !t.incognito);
  if (!tabs.length) tabs = [newTabObj()];
  tabs = tabs.map((t) => ({ ...t, loading: false, canBack: false, canForward: false, error: null }));
  let activeId = read('activeId', tabs[0].id);
  if (!tabs.find((t) => t.id === activeId)) activeId = tabs[0].id;
  return {
    tabs, activeId,
    groups: read('groups', []),
    history: read('history', []),
    bookmarks: read('bookmarks', []),
    shortcuts: read('shortcuts', DEFAULT_SHORTCUTS),
    searchHistory: read('searchHistory', []),
    downloads: read('downloads', []),
    settings: { ...DEFAULTS, ...read('settings', {}) },
    thumbs: read('thumbs', {}),
    // volatile
    nav: ['browser'], params: {}, overlay: null, toast: null, find: null, closed: [], prog: {}
  };
}

let state = initial();
const subs = new Set();
const dirty = new Set();
let timer = null;

function flush() {
  timer = null;
  dirty.forEach((k) => {
    try {
      let v = state[k];
      if (k === 'tabs') v = v.filter((t) => !t.incognito);
      localStorage.setItem(P + k, JSON.stringify(v));
    } catch (e) {
      if (k === 'thumbs') { try { localStorage.removeItem(P + 'thumbs'); } catch (e2) { /* ignore */ } }
    }
  });
  dirty.clear();
}

export const getState = () => state;
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export function set(patch) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  for (const k in p) if (PERSIST.includes(k)) dirty.add(k);
  if (dirty.size && !timer) timer = setTimeout(flush, 400);
  subs.forEach((f) => f());
}
export function useStore(sel) { return useSyncExternalStore(subscribe, () => sel(state)); }
export const useActiveTab = () => useStore((s) => s.tabs.find((t) => t.id === s.activeId) || s.tabs[0]);
