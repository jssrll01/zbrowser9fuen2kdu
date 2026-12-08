import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icons.jsx';
import { Favicon, Popup, PItem } from '../components/Ui.jsx';
import { useStore } from '../lib/store.js';
import { goBrowser, navigate, go, voiceSearch, openLens, goBackScreen } from '../lib/engine.js';
import { isNative } from '../lib/zwebview.js';
import { looksLikeUrl, displayUrl } from '../lib/url.js';

const TREND = ['world news today', 'weather today', 'new android phones', 'trending movies', 'football scores', 'tech news', 'free ai tools', 'easy recipes'];
const AI = 'https://www.google.com/search?udm=50';

async function readClip() {
  try {
    if (isNative) {
      const { Clipboard } = await import('@capacitor/clipboard');
      const r = await Clipboard.read();
      return String(r.type || '').includes('text') ? String(r.value || '') : '';
    }
    return (await navigator.clipboard.readText()) || '';
  } catch (e) { return ''; }
}

export default function Omnibox() {
  const params = useStore((s) => s.params.omnibox) || {};
  const activeId = useStore((s) => s.activeId);
  const history = useStore((s) => s.history);
  const bookmarks = useStore((s) => s.bookmarks);
  const searchHistory = useStore((s) => s.searchHistory);
  const [q, setQ] = useState(params.value || '');
  const [sug, setSug] = useState([]);
  const [plus, setPlus] = useState(false);
  const [copied, setCopied] = useState('');
  const [reveal, setReveal] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (el) { el.focus(); el.select(); }
    readClip().then(setCopied);
  }, []);

  useEffect(() => {
    setSug([]);
    const v = q.trim();
    if (!v || looksLikeUrl(v)) return undefined;
    const ac = new AbortController();
    const h = setTimeout(async () => {
      try {
        const r = await fetch('https://suggestqueries.google.com/complete/search?client=firefox&q=' + encodeURIComponent(v), { signal: ac.signal });
        const j = await r.json();
        setSug((j[1] || []).slice(0, 6));
      } catch (e) { /* ignore */ }
    }, 160);
    return () => { clearTimeout(h); ac.abort(); };
  }, [q]);

  const submit = (text) => {
    const v = (text == null ? q : text).trim();
    if (!v) return;
    goBrowser();
    navigate(activeId, v);
  };

  const rows = useMemo(() => {
    const v = q.trim().toLowerCase();
    if (!v) return searchHistory.slice(0, 13).map((t) => ({ k: 'h' + t, type: 'recent', text: t }));
    const out = [], seen = new Set();
    const push = (r) => { const key = r.type + r.text; if (seen.has(key) || out.length >= 10) return; seen.add(key); out.push(r); };
    push({ k: 'q', type: looksLikeUrl(q) ? 'nav' : 'search', text: q.trim() });
    bookmarks.filter((b) => (b.title + ' ' + b.url).toLowerCase().includes(v)).slice(0, 3).forEach((b) => push({ k: 'b' + b.id, type: 'bookmark', text: b.title || b.url, url: b.url }));
    history.filter((h) => (h.title + ' ' + h.url).toLowerCase().includes(v)).slice(0, 4).forEach((h) => push({ k: 'p' + h.id, type: 'page', text: h.title || h.url, url: h.url }));
    searchHistory.filter((t) => t.toLowerCase().includes(v) && t.toLowerCase() !== v).slice(0, 3).forEach((t) => push({ k: 'r' + t, type: 'recent', text: t }));
    sug.forEach((t) => push({ k: 's' + t, type: 'search', text: t }));
    return out;
  }, [q, sug, history, bookmarks, searchHistory]);

  const icon = { recent: 'history', search: 'search', nav: 'globe', bookmark: 'star', trend: 'trend' };
  const Row = ({ r, i }) => (
    <div className="orow rip" style={{ '--i': Math.min(i, 9) }} onClick={() => (r.url ? (goBrowser(), navigate(activeId, r.url)) : submit(r.text))}>
      {r.type === 'page' ? <Favicon url={r.url} size={22} /> : <Icon name={icon[r.type]} className="oi" />}
      <div className="ot"><div className="o1">{r.text}</div>{r.url && <div className="o2">{displayUrl(r.url)}</div>}</div>
      {!r.url && (
        <button className="ibtn rip" aria-label="Fill in" onClick={(e) => { e.stopPropagation(); setQ(r.text); ref.current && ref.current.focus(); }}><Icon name="northwest" /></button>
      )}
    </div>
  );

  return (
    <div className="screen bg2">
      <div className="omni-bar">
        <button className="ibtn rip" aria-label="Add" onClick={() => setPlus(true)}><Icon name="add" /></button>
        <input
          ref={ref} className="omni-in" value={q} placeholder="Search Google or type URL" enterKeyHint="go"
          autoCapitalize="none" autoCorrect="off" spellCheck="false"
          onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
        />
        {q ? <button className="ibtn rip" aria-label="Clear" onClick={() => { setQ(''); ref.current && ref.current.focus(); }}><Icon name="close" /></button>
          : <button className="ibtn rip" aria-label="Voice search" onClick={voiceSearch}><Icon name="mic" /></button>}
        <button className="ibtn rip" aria-label="Lens" onClick={openLens}><Icon name="lens" /></button>
      </div>
      <Popup open={plus} onClose={() => setPlus(false)} style={{ left: 12, top: 'calc(var(--sat) + 60px)', width: 240 }}>
        <PItem icon="gallery" label="Gallery" onClick={() => { setPlus(false); submit(AI); }} />
        <PItem icon="camera" label="Camera" onClick={() => { setPlus(false); submit(AI); }} />
        <PItem icon="tabsGrid" label="Tabs" onClick={() => { setPlus(false); goBackScreen(); go('tabs'); }} />
        <PItem icon="attach" label="Files" onClick={() => { setPlus(false); submit(AI); }} />
        <div className="pdiv" />
        <div className="pcap">Tools</div>
        <PItem icon="aimode" label="AI Mode" onClick={() => { setPlus(false); submit(AI); }} />
        <PItem icon="createimg" label="Create images" onClick={() => { setPlus(false); submit('https://gemini.google.com/app'); }} />
        <PItem icon="canvas" label="Canvas" onClick={() => { setPlus(false); submit(AI); }} />
      </Popup>
      <div className="olist">
        {!q && copied && (
          <div className="ocard">
            <div className="orow rip" onClick={() => submit(copied)}>
              <Icon name="search" className="oi" />
              <div className="ot"><div className="o1">{reveal ? copied : 'Text that you copied'}</div></div>
              <button className="ibtn rip" aria-label="Show copied text" onClick={(e) => { e.stopPropagation(); setReveal((r) => !r); }}><Icon name={reveal ? 'eyeoff' : 'eye'} /></button>
            </div>
          </div>
        )}
        {rows.length > 0 && <div className="ocard">{rows.map((r, i) => <Row key={r.k} r={r} i={i} />)}</div>}
        {!q && (
          <>
            <div className="osec">Trending searches</div>
            <div className="ocard">{TREND.map((t, i) => <Row key={t} r={{ k: t, type: 'trend', text: t }} i={i} />)}</div>
          </>
        )}
      </div>
    </div>
  );
}
