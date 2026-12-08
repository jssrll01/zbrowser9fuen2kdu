import { Icon } from '../components/Icons.jsx';
import { Favicon } from '../components/Ui.jsx';
import { Head, Empty } from '../components/Ctl.jsx';
import { useStore, set } from '../lib/store.js';
import { goBackScreen, go, switchTab } from '../lib/engine.js';
import { displayUrl } from '../lib/url.js';

export default function Recent() {
  const closed = useStore((s) => s.closed);
  const restore = (c) => {
    set((st) => {
      const tabs = st.tabs.slice();
      tabs.splice(Math.min(c.index, tabs.length), 0, c.tab);
      return { tabs, closed: st.closed.filter((x) => x !== c) };
    });
    switchTab(c.tab.id);
  };
  return (
    <div className="screen">
      <Head title="Recent tabs" onBack={goBackScreen} />
      <div className="sbody">
        <div className="osec">Recently closed</div>
        {!closed.length ? <Empty icon="tabsGrid" text="Tabs you close appear here" /> : (
          <div className="ocard">
            {closed.map((c, i) => (
              <div key={c.tab.id} className="orow rip" style={{ '--i': Math.min(i, 9) }} onClick={() => restore(c)}>
                <Favicon url={c.tab.url} src={c.tab.favicon} size={22} />
                <div className="ot"><div className="o1">{c.tab.title || displayUrl(c.tab.url) || 'New tab'}</div><div className="o2">{c.tab.url ? displayUrl(c.tab.url) : 'New tab'}</div></div>
              </div>
            ))}
          </div>
        )}
        <div className="osec">Tabs from other devices</div>
        <div className="sinfo">ZBrowser keeps everything on this device, so there are no tabs from other devices.</div>
        <div className="srow rip" onClick={() => go('history')}><Icon name="history" className="si" /><div className="st"><b>Show full history</b></div></div>
      </div>
    </div>
  );
}
