import { Capacitor, registerPlugin } from '@capacitor/core';

export const isNative = Capacitor.isNativePlatform();
const Native = isNative ? registerPlugin('ZWebView') : null;

const subs = {};
const emit = (n, d) => { (subs[n] || []).forEach((f) => { try { f(d); } catch (e) { /* ignore */ } }); };
export function onZ(name, fn) {
  if (isNative) { Native.addListener(name, fn); return; }
  subs[name] = subs[name] || new Set();
  subs[name].add(fn);
}

// Dev fallback: iframe per tab (blocked sites show a Chrome-style error page)
const F = (() => {
  const frames = new Map();
  const hist = new Map();
  let box = null, cur = null, vis = true, b = { x: 0, y: 0, width: 0, height: 0 };
  const BLOCK = /(^|\.)(google\.[a-z.]+|youtube\.com|facebook\.com|instagram\.com|x\.com|twitter\.com|github\.com|linkedin\.com|reddit\.com|netflix\.com|amazon\.[a-z.]+|chatgpt\.com|openai\.com|claude\.ai|microsoft\.com|live\.com|paypal\.com|whatsapp\.com|tiktok\.com)$/i;
  const ensureBox = () => {
    if (box) return box;
    box = document.createElement('div');
    box.id = 'zb-frames';
    Object.assign(box.style, { position: 'fixed', zIndex: '5', display: 'none', background: '#fff', overflow: 'hidden' });
    document.body.appendChild(box);
    return box;
  };
  const paint = () => {
    const bx = ensureBox();
    Object.assign(bx.style, { display: vis && cur ? 'block' : 'none', left: b.x + 'px', top: b.y + 'px', width: b.width + 'px', height: b.height + 'px' });
    frames.forEach((f, k) => { f.style.display = k === cur ? 'block' : 'none'; });
  };
  const nav = (id) => { const h = hist.get(id); if (h) emit('navState', { tabId: id, canGoBack: h.i > 0, canGoForward: h.i < h.s.length - 1 }); };
  const fail = (id, url, code, description) => emit('loadError', { tabId: id, url, code, description });
  const load = (id, url, push) => {
    const h = hist.get(id), f = frames.get(id);
    if (!h || !f) return;
    if (push) { h.s = h.s.slice(0, h.i + 1); h.s.push(url); h.i++; }
    h.url = url;
    emit('pageStarted', { tabId: id, url });
    emit('progress', { tabId: id, progress: 0.3 });
    nav(id);
    clearTimeout(h.t);
    let host = '';
    try { host = new URL(url).hostname; } catch (e) { fail(id, url, 'ERR_INVALID_URL', 'The URL is invalid.'); return; }
    if (!navigator.onLine) { fail(id, url, 'ERR_INTERNET_DISCONNECTED', 'No internet'); return; }
    if (BLOCK.test(host)) { h.t = setTimeout(() => fail(id, url, 'ERR_BLOCKED_BY_RESPONSE', host + ' refused to connect.'), 300); return; }
    h.t = setTimeout(() => fail(id, url, 'ERR_CONNECTION_TIMED_OUT', 'Took too long to respond.'), 15000);
    f.src = url;
  };
  return {
    async createTab({ tabId, url }) {
      ensureBox();
      const f = document.createElement('iframe');
      f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-downloads allow-modals');
      Object.assign(f.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', border: '0', background: '#fff', display: 'none' });
      f.onload = () => {
        const h = hist.get(tabId);
        if (!h || !h.url || f.src === 'about:blank') return;
        clearTimeout(h.t);
        let host = '';
        try { host = new URL(h.url).hostname; } catch (e) { /* ignore */ }
        emit('titleChanged', { tabId, title: host });
        emit('urlChanged', { tabId, url: h.url });
        emit('sslState', { tabId, state: h.url.startsWith('https:') ? 'secure' : 'insecure' });
        emit('pageFinished', { tabId, url: h.url, title: host });
      };
      box.appendChild(f);
      frames.set(tabId, f);
      hist.set(tabId, { s: [], i: -1, url: '', t: 0 });
      if (url) load(tabId, url, true);
    },
    async closeTab({ tabId }) { const f = frames.get(tabId); if (f) f.remove(); frames.delete(tabId); hist.delete(tabId); if (cur === tabId) cur = null; paint(); },
    async switchTab({ tabId }) { cur = tabId; paint(); },
    async loadUrl({ tabId, url }) { load(tabId, url, true); },
    async goBack({ tabId }) { const h = hist.get(tabId); if (h && h.i > 0) { h.i--; load(tabId, h.s[h.i], false); } },
    async goForward({ tabId }) { const h = hist.get(tabId); if (h && h.i < h.s.length - 1) { h.i++; load(tabId, h.s[h.i], false); } },
    async reload({ tabId }) { const h = hist.get(tabId); if (h && h.url) load(tabId, h.url, false); },
    async stop({ tabId }) {
      const f = frames.get(tabId), h = hist.get(tabId);
      if (f && h) { clearTimeout(h.t); f.src = 'about:blank'; emit('pageFinished', { tabId, url: h.url, title: '' }); }
    },
    async setBounds(r) { b = { x: r.x, y: r.y, width: r.width, height: r.height }; paint(); },
    async show() { vis = true; paint(); },
    async hide() { vis = false; paint(); },
    async findInPage() { emit('findResult', { active: 0, total: 0 }); },
    async setDesktopMode() {},
    async clearData() {},
    async captureThumbnail() { return { data: '' }; },
    async setPolicy() {},
    async share({ text }) { try { if (navigator.share) await navigator.share({ text }); else await navigator.clipboard.writeText(text); } catch (e) { /* ignore */ } },
    async info() { return { webview: '158.0.8127.42', android: 'Preview', model: 'Browser', build: 'dev' }; }
  };
})();

const M = ['createTab', 'closeTab', 'switchTab', 'loadUrl', 'goBack', 'goForward', 'reload', 'stop', 'setBounds', 'show', 'hide', 'findInPage', 'setDesktopMode', 'clearData', 'captureThumbnail', 'setPolicy', 'share', 'info'];
export const zw = Object.fromEntries(M.map((m) => [m, (a = {}) => (isNative ? Native[m](a) : F[m](a))]));
