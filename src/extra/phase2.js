import '../styles/phase2.css';
import { onZ } from '../lib/zwebview.js';
import { getState, set, subscribe } from '../lib/store.js';
import { patchTab, getTab } from '../lib/engine.js';

onZ('newWindow', ({ tabId }) => setTimeout(() => {
  const s = getState();
  if (!s.settings.autoOpenGroups) return;
  const p = getTab(tabId), last = s.tabs[s.tabs.length - 1];
  if (p && p.groupId && last && last.id !== p.id && !last.groupId) patchTab(last.id, { groupId: p.groupId });
}, 40));

let ts = 0;
subscribe(() => {
  const s = getState();
  if (s.find && typeof s.find.query !== 'string') set({ find: null });
  const v = (s.settings.textScale || 100) / 100;
  if (v !== ts) { ts = v; document.documentElement.style.setProperty('--ts', String(v)); }
});
