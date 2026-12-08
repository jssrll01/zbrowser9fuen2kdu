import { useState } from 'react';
import { Dialog } from '../components/Ui.jsx';
import { Chk } from '../components/Ctl.jsx';
import { closeOverlay } from '../lib/engine.js';
import { deleteData } from '../lib/actions.js';

const R = [['hour', 'Last hour'], ['day', 'Last 24 hours'], ['week', 'Last 7 days'], ['month', 'Last 4 weeks'], ['all', 'All time']];
export default function DeleteData() {
  const [range, setRange] = useState('hour');
  const [c, setC] = useState({ history: true, cookies: true, cache: true, forms: false, searches: false, downloads: false });
  const t = (k) => (v) => setC((o) => ({ ...o, [k]: v }));
  return (
    <Dialog
      open onClose={closeOverlay} title="Delete browsing data"
      actions={<><button className="tbtn rip" onClick={closeOverlay}>Cancel</button><button className="tbtn rip" onClick={() => { deleteData({ range, ...c }); closeOverlay(); }}>Delete data</button></>}
    >
      <select className="fld" value={range} onChange={(e) => setRange(e.target.value)}>{R.map((r) => <option key={r[0]} value={r[0]}>{r[1]}</option>)}</select>
      <Chk on={c.history} onChange={t('history')} label="Browsing history" sub="Clears history from this device" />
      <Chk on={c.cookies} onChange={t('cookies')} label="Cookies and site data" sub="Signs you out of most sites (clears all, not just the range)" />
      <Chk on={c.cache} onChange={t('cache')} label="Cached images and files" sub="Frees up space and tab thumbnails" />
      <Chk on={c.forms} onChange={t('forms')} label="Autofill form data" />
      <Chk on={c.searches} onChange={t('searches')} label="Search history" />
      <Chk on={c.downloads} onChange={t('downloads')} label="Download history" />
    </Dialog>
  );
}
