import { zw } from './zwebview.js';
import { getState, set, uid } from './store.js';
import { patchTab, toast, openTab, closeTab } from './engine.js';

export function createGroup(ids, name = '') {
  const g = { id: uid(), name };
  set((s) => ({ groups: [...s.groups, g], tabs: s.tabs.map((t) => (ids.includes(t.id) ? { ...t, groupId: g.id } : t)) }));
  return g.id;
}
export function newGroupTab(incognito) {
  const g = { id: uid(), name: '' };
  set((s) => ({ groups: [...s.groups, g] }));
  openTab({ incognito, groupId: g.id });
}
export const ungroup = (gid) => set((s) => ({ tabs: s.tabs.map((t) => (t.groupId === gid ? { ...t, groupId: null } : t)), groups: s.groups.filter((g) => g.id !== gid) }));
export const renameGroup = (gid, name) => set((s) => ({ groups: s.groups.map((g) => (g.id === gid ? { ...g, name } : g)) }));
export const addToGroup = (tid, gid) => patchTab(tid, { groupId: gid });
export function removeFromGroup(tid) {
  patchTab(tid, { groupId: null });
  set((s) => ({ groups: s.groups.filter((g) => s.tabs.some((t) => t.groupId === g.id)) }));
}
export function closeGroup(gid) {
  getState().tabs.filter((t) => t.groupId === gid).forEach((t) => closeTab(t.id, { silent: true, noUndo: true }));
  toast('Tab group closed');
}

const RANGES = { hour: 36e5, day: 864e5, week: 6048e5, month: 24192e5, all: 0 };
export function deleteData(o) {
  const cut = o.range === 'all' ? 0 : Date.now() - RANGES[o.range];
  const p = {};
  if (o.history) p.history = getState().history.filter((h) => h.ts < cut);
  if (o.searches) p.searchHistory = [];
  if (o.downloads) p.downloads = [];
  if (o.cache) p.thumbs = {};
  if (Object.keys(p).length) set(p);
  const types = [];
  if (o.history) types.push('history');
  if (o.cache) types.push('cache');
  if (o.forms) types.push('forms');
  if (o.cookies) types.push('cookies', 'siteData');
  if (types.length) zw.clearData({ types, range: o.range });
  toast('Browsing data deleted');
}
