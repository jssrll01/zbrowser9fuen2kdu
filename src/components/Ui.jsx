import { memo, useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { useStore } from '../lib/store.js';
import { pushBack, dismissToast } from '../lib/engine.js';
import { fav, shortHost } from '../lib/url.js';

export function useBack(open, fn) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => { if (!open) return undefined; return pushBack(() => ref.current()); }, [open]);
}

export function useLongPress(cb, ms = 480) {
  const t = useRef(0), fired = useRef(false), st = useRef([0, 0]);
  return {
    onPointerDown: (e) => { fired.current = false; st.current = [e.clientX, e.clientY]; clearTimeout(t.current); t.current = setTimeout(() => { fired.current = true; cb(); }, ms); },
    onPointerMove: (e) => { if (Math.hypot(e.clientX - st.current[0], e.clientY - st.current[1]) > 10) clearTimeout(t.current); },
    onPointerUp: () => clearTimeout(t.current),
    onPointerCancel: () => clearTimeout(t.current),
    onClickCapture: (e) => { if (fired.current) { e.stopPropagation(); e.preventDefault(); fired.current = false; } }
  };
}

export const IconBtn = memo(function IconBtn({ icon, onClick, label, size = 24, className = '', ...rest }) {
  return <button className={'ibtn rip ' + className} aria-label={label} onClick={onClick} {...rest}><Icon name={icon} size={size} /></button>;
});

export const TabCount = memo(function TabCount({ n, onClick }) {
  return <button className="tabcount rip" aria-label="Switch tabs" onClick={onClick}><span className="tc-box">{n > 99 ? ':)' : n}</span></button>;
});

export const Favicon = memo(function Favicon({ url, src, size = 20 }) {
  const u = src || (url ? fav(url, 64) : '');
  const [bad, setBad] = useState(false);
  useEffect(() => { setBad(false); }, [u]);
  if (!u || bad) return <span className="fav-fb" style={{ width: size, height: size, fontSize: size * 0.55 }}>{(shortHost(url) || 'N')[0].toUpperCase()}</span>;
  return <img className="fav" width={size} height={size} src={u} alt="" draggable="false" onError={() => setBad(true)} />;
});

export function Popup({ open, onClose, style, origin = 'top left', children }) {
  useBack(open, onClose);
  if (!open) return null;
  return (
    <>
      <div className="scrim" onPointerDown={onClose} />
      <div className="popup" style={{ ...style, transformOrigin: origin }}>{children}</div>
    </>
  );
}
export const PItem = ({ icon, label, onClick }) => (
  <button className="pitem rip" onClick={onClick}><Icon name={icon} /><span>{label}</span></button>
);

export function Dialog({ open, onClose, title, children, actions }) {
  useBack(open, onClose);
  if (!open) return null;
  return (
    <div className="dlg-wrap" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dlg" role="dialog"><h3>{title}</h3>{children}<div className="dact">{actions}</div></div>
    </div>
  );
}

export function Snackbar() {
  const t = useStore((s) => s.toast);
  useEffect(() => { if (!t) return undefined; const h = setTimeout(dismissToast, 4200); return () => clearTimeout(h); }, [t]);
  if (!t) return null;
  return (
    <div className="snack" key={t.id}>
      <span>{t.text}</span>
      {t.label && <button className="snack-a rip" onClick={() => { if (t.onAction) t.onAction(); dismissToast(); }}>{t.label}</button>}
    </div>
  );
}
