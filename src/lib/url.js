export const ENGINES = {
  google: { name: 'Google', url: 'https://www.google.com/search?q=%s', home: 'https://www.google.com' },
  bing: { name: 'Bing', url: 'https://www.bing.com/search?q=%s', home: 'https://www.bing.com' },
  duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s', home: 'https://duckduckgo.com' },
  yahoo: { name: 'Yahoo!', url: 'https://search.yahoo.com/search?p=%s', home: 'https://search.yahoo.com' },
  ecosia: { name: 'Ecosia', url: 'https://www.ecosia.org/search?q=%s', home: 'https://www.ecosia.org' },
  brave: { name: 'Brave', url: 'https://search.brave.com/search?q=%s', home: 'https://search.brave.com' }
};
const IP = /^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?([/?#].*)?$/i;
const DOM = /^([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?([/?#].*)?$/i;
const SCH = /^(https?|ftp|file|about|data|javascript|chrome|view-source|tel|mailto|intent):/i;

export function looksLikeUrl(s) {
  s = (s || '').trim();
  if (!s || /\s/.test(s)) return false;
  return SCH.test(s) || IP.test(s) || DOM.test(s);
}
export function toUrl(input, engine = 'google') {
  const s = (input || '').trim();
  if (!s) return '';
  if (looksLikeUrl(s)) {
    if (SCH.test(s)) return s;
    return (IP.test(s) ? 'http://' : 'https://') + s;
  }
  return (ENGINES[engine] || ENGINES.google).url.replace('%s', encodeURIComponent(s));
}
export function shortHost(url) {
  if (!url) return '';
  try { return new URL(url).hostname.replace(/^www\./, '') || url; } catch (e) { return url; }
}
export function displayUrl(url) {
  return (url || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
}
export function fav(url, size = 64) {
  return 'https://www.google.com/s2/favicons?sz=' + size + '&domain_url=' + encodeURIComponent(url || '');
}
export function ago(ts) {
  const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return m + (m === 1 ? ' minute ago' : ' minutes ago');
  const h = Math.round(m / 60);
  if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
  const d = Math.round(h / 24);
  return d + (d === 1 ? ' day ago' : ' days ago');
}
