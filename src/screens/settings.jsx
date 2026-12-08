import { useEffect, useState } from 'react';
import { Icon } from '../components/Icons.jsx';
import { Favicon, useBack } from '../components/Ui.jsx';
import { Switch, Radio, Head, Empty } from '../components/Ctl.jsx';
import { useStore, set } from '../lib/store.js';
import { goBackScreen, go, openOverlay, toast, openTab } from '../lib/engine.js';
import { zw } from '../lib/zwebview.js';
import { ENGINES, shortHost } from '../lib/url.js';

const up = (k, v) => set((s) => ({ settings: { ...s.settings, [k]: v } }));
const L = (arr, v) => ((arr.find((x) => String(x[0]) === String(v)) || [0, ''])[1]);
const PERM = [['allow', 'Allowed'], ['ask', 'Ask first'], ['block', 'Not allowed']];
const PERMS = [
  ['location', 'Location', 'Sites can ask for your location'], ['camera', 'Camera', 'Sites can ask to use your camera'],
  ['microphone', 'Microphone', 'Sites can ask to use your microphone'], ['notifications', 'Notifications', 'Sites can ask to send notifications'],
  ['embedded', 'Embedded content', 'Sites can ask to use information they have saved about you'], ['motion', 'Motion sensors', 'Sites can use motion sensors'],
  ['nfc', 'NFC devices', 'Sites can ask to use NFC'], ['usb', 'USB devices', 'Sites can ask to connect to USB devices'],
  ['serial', 'Serial ports', 'Sites can ask to connect to serial ports'], ['hid', 'HID devices', 'Sites can ask to connect to HID devices'],
  ['fileEditing', 'File editing', 'Sites can ask to edit files and folders'], ['clipboard', 'Clipboard', 'Sites can ask to see your clipboard'],
  ['vr', 'Virtual reality', 'Sites can ask to use virtual reality devices'], ['ar', 'Augmented reality', 'Sites can ask to create a 3D map of your surroundings'],
  ['deviceUse', 'Device use', 'Sites can ask to know when you are using your device'], ['windowMgmt', 'Window management', 'Sites can ask to manage windows on your screens']
];
const LANGS = ['English (United States)', 'English (United Kingdom)', 'Español', 'Français', 'Deutsch', 'Português (Brasil)', 'हिन्दी', '日本語', '中文 (简体)'].map((x) => [x, x]);
const CH = {
  theme: [['system', 'System default'], ['light', 'Light'], ['dark', 'Dark']],
  tpc: [['allow', 'Allow third-party cookies'], ['incognito', 'Block third-party cookies in Incognito'], ['block', 'Block third-party cookies']],
  preload: [['standard', 'Standard preloading', 'Pages you may visit are loaded in advance for faster browsing'], ['none', 'No preloading', 'Pages load only when you open them']],
  sb: [['enhanced', 'Enhanced protection', 'Faster, proactive protection against dangerous sites, downloads and extensions'], ['standard', 'Standard protection', 'Protects against sites, downloads and extensions that are known to be dangerous'], ['none', 'No protection (not recommended)', 'Does not protect you against dangerous websites']],
  dns: [['off', 'Off'], ['auto', 'Automatic'], ['cloudflare', 'Cloudflare (1.1.1.1)'], ['google', 'Google (Public DNS)']],
  js: [['faster', 'Faster', 'Optimises JavaScript for speed'], ['secure', 'More secure', 'Turns off some optimisations for extra protection']],
  inactive: [[7, 'After 7 days'], [14, 'After 14 days'], [21, 'After 21 days'], [0, 'Never']],
  short: [['share', 'Share this page'], ['voice', 'Voice search'], ['newtab', 'New tab']],
  lang: LANGS, perm: PERM
};
const nav = (to, title, icon, sub) => ({ k: 'nav', to, title, icon, sub });
const pick = (key, title, ch, icon, extra) => ({ k: 'pick', key, title, ch, icon, ...extra });
const sw = (key, title, d, sub, icon) => ({ k: 'sw', key, title, d, sub, icon });
const act = (title, sub, run, icon) => ({ k: 'act', title, sub, run, icon });
const hdr = (title) => ({ k: 'hdr', title });
const info = (title) => ({ k: 'info', title });

const PAGES = {
  main: { title: 'Settings', items: [
    nav('you', 'You and Google', 'person', (s) => s.profileName || 'Guest'), nav('gservices', 'Google services', 'shield'), hdr('Basics'),
    nav('engine', 'Search engine', 'search', (s) => (ENGINES[s.searchEngine] || ENGINES.google).name),
    nav('addressbar', 'Address bar', 'tune', (s) => (s.addressBar === 'top' ? 'Top' : 'Bottom')),
    nav('privacy', 'Privacy and security', 'lock'), nav('safety', 'Safety check', 'check'), nav('defbrowser', 'Default browser', 'chrome'),
    nav('autofill', 'Autofill and passwords', 'edit'), nav('tabs', 'Tabs and tab groups', 'tabsGrid'),
    nav('homepage', 'Homepage', 'home', (s) => (s.homepage ? 'On' : 'Off')), nav('notif', 'Notifications', 'bell'), nav('appearance', 'Appearance', 'palette'),
    hdr('Advanced'),
    nav('access', 'Accessibility', 'access', (s) => s.textScale + '% text scaling'), nav('sites', 'Site settings', 'globe'),
    nav('langs', 'Languages', 'text', (s) => s.language), nav('dl', 'Downloads', 'download'), nav('about', 'About Chrome', 'info')
  ] },
  gservices: { title: 'Google services', items: [
    sw('autocomplete', 'Autocomplete searches and URLs', true, 'Uses your history to suggest as you type'),
    sw('usageStats', 'Usage statistics and crash reports', false, 'Help improve ZBrowser'),
    sw('betterSearch', 'Make searches and browsing better', false, 'Sends URLs of pages you visit to Google'),
    sw('imageDesc', 'Get image descriptions from Google', false, 'Descriptions help screen reader users')
  ] },
  privacy: { title: 'Privacy and security', items: [
    act('Delete browsing data', 'Delete history, cookies, cache and more', () => openOverlay('DeleteData'), 'trash'),
    nav('privguide', 'Privacy guide', 'shield', () => 'Review key privacy and security controls'),
    pick('thirdPartyCookies', 'Third-party cookies', 'tpc', 'lock'),
    sw('dnt', 'Send a “Do Not Track” request', false, 'Sites are asked not to track you', 'eyeoff'),
    pick('preload', 'Preload pages', 'preload', 'refresh'),
    sw('lockIncognito', 'Lock Incognito tabs when you leave ZBrowser', false, 'Needs your screen lock to reopen', 'incognito'),
    pick('safeBrowsing', 'Safe Browsing', 'sb', 'shield'),
    sw('httpsOnly', 'Always use secure connections', false, 'Warn before loading sites that don’t support HTTPS', 'lock'),
    pick('secureDns', 'Use secure DNS', 'dns', 'globe'),
    pick('jsOptimise', 'JavaScript optimisation and security', 'js', 'settings'),
    sw('paymentMethods', 'Allow sites to check saved payment methods', true, null, 'edit')
  ] },
  privguide: { title: 'Privacy guide', items: [
    info('Review key privacy and security controls in a few taps.'),
    act('Delete browsing data', 'Start with a clean slate', () => openOverlay('DeleteData'), 'trash'),
    pick('thirdPartyCookies', 'Third-party cookies', 'tpc', 'lock'), pick('safeBrowsing', 'Safe Browsing', 'sb', 'shield'),
    sw('dnt', 'Send a “Do Not Track” request', false, null, 'eyeoff')
  ] },
  defbrowser: { title: 'Default browser', items: [
    info('Make ZBrowser your default browser so links from other apps open here.'),
    act('Set as default browser', 'Choose ZBrowser in Android’s Default apps', () => toast('Android Settings → Apps → Default apps → Browser app'), 'chrome')
  ] },
  autofill: { title: 'Autofill and passwords', items: [
    info('Everything is stored on this device only.'),
    sw('autofill', 'Autofill forms', true, 'Fill in addresses and contact details'),
    sw('savePw', 'Offer to save passwords', true, 'Passwords stay on this device'),
    sw('autoSignin', 'Auto sign-in', true, 'Sign in to sites automatically'),
    sw('savePay', 'Save and fill payment methods', true, 'Cards stay on this device')
  ] },
  tabs: { title: 'Tabs and tab groups', items: [
    pick('inactiveDays', 'Inactive tabs', 'inactive', 'tabsGrid'),
    sw('autoOpenGroups', 'Automatically open tab groups', false, 'Links opened from a tab group stay in that group', 'group')
  ] },
  notif: { title: 'Notifications', items: [
    sw('notifyOn', 'Notifications', true, 'Allow ZBrowser to notify you'), sw('notifyDl', 'Downloads', true, 'Progress and completed downloads'),
    sw('notifyTips', 'Tips and suggestions', false, 'Occasional hints about features')
  ] },
  appearance: { title: 'Appearance', items: [
    pick('theme', 'Theme', 'theme', 'palette'), pick('toolbarShortcut', 'Toolbar shortcut', 'short', 'share'),
    sw('bottomToolbar', 'Bottom toolbar', true, 'Show back, tabs and menu at the bottom', 'tabsGrid'),
    nav('addressbar', 'Address bar position', 'tune', (s) => (s.addressBar === 'top' ? 'Top' : 'Bottom'))
  ] },
  sites: { title: 'Site settings', items: [
    nav('allsites', 'All sites', 'globe', () => 'Sites you have visited'),
    sw('javascript', 'JavaScript', true, null, 'settings'), sw('desktopSite', 'Desktop site', false, 'Request the desktop version on new tabs', 'desktop'),
    pick('thirdPartyCookies', 'Third-party cookies', 'tpc', 'lock'), hdr('Permissions'),
    ...PERMS.map((p) => pick(p[0], p[1], 'perm', null, { desc: p[2] }))
  ] },
  langs: { title: 'Languages', items: [pick('language', 'App language', 'lang', 'text'), sw('translate', 'Offer to translate pages', true, 'Offer when a page is in another language', 'globe')] },
  dl: { title: 'Downloads', items: [
    act('Downloads', 'See files you have downloaded', () => go('downloads'), 'download'), info('Files are saved to the Downloads folder on your device.')
  ] }
};
const TITLES = { you: 'You and Google', engine: 'Search engine', addressbar: 'Address bar', safety: 'Safety check', homepage: 'Homepage', access: 'Accessibility', allsites: 'All sites', about: 'About Chrome' };

function Item({ it, st, push }) {
  if (it.k === 'hdr') return <div className="sh">{it.title}</div>;
  if (it.k === 'info') return <div className="sinfo">{it.title}</div>;
  const v = st[it.key] === undefined ? it.d : st[it.key];
  const sub = typeof it.sub === 'function' ? it.sub(st) : it.sub;
  const lead = it.icon ? <Icon name={it.icon} className="si" /> : null;
  const body = (s) => <div className="st"><b>{it.title}</b>{s && <small>{s}</small>}</div>;
  if (it.k === 'sw') {
    const s2 = it.key === 'javascript' ? (v !== false ? 'Allowed (recommended)' : 'Blocked') : sub;
    return <div className="srow rip" role="switch" aria-checked={!!v} onClick={() => up(it.key, !v)}>{lead}{body(s2)}<Switch on={!!v} /></div>;
  }
  if (it.k === 'pick') return <div className="srow rip" onClick={() => push({ p: 'pick', it })}>{lead}{body(L(CH[it.ch], v))}</div>;
  if (it.k === 'nav') return <div className="srow rip" onClick={() => push({ p: it.to })}>{lead}{body(sub)}</div>;
  return <div className="srow rip" onClick={it.run}>{lead}{body(sub)}</div>;
}

function PickPage({ it, st }) {
  const v = st[it.key] === undefined ? it.d : st[it.key];
  return (
    <div>
      {it.desc && <div className="sinfo">{it.desc}</div>}
      {CH[it.ch].map((o) => <Radio key={String(o[0])} on={String(v) === String(o[0])} onChange={() => up(it.key, o[0])} label={o[1]} sub={o[2]} />)}
    </div>
  );
}

function AddressBarPage({ st }) {
  return (
    <div>
      <div className="ill">
        {['top', 'bottom'].map((p) => (
          <div key={p} className={'phn ' + (p === 'top' ? 't' : 'b') + (st.addressBar === p ? ' on' : '')} onClick={() => up('addressBar', p)}><i /></div>
        ))}
      </div>
      <Radio on={st.addressBar === 'top'} onChange={() => up('addressBar', 'top')} label="Top" sub="Default position" />
      <Radio on={st.addressBar === 'bottom'} onChange={() => up('addressBar', 'bottom')} label="Bottom" sub="Easier to reach with one hand" />
      <div className="sinfo">Tip: touch and hold the address bar to switch quickly.</div>
    </div>
  );
}

function SafetyPage({ st }) {
  const [s, setS] = useState('idle');
  const run = () => { setS('run'); setTimeout(() => setS('done'), 1300); };
  const R = (ok, a, b) => <div className="srow"><Icon name={ok ? 'check' : 'warning'} className={'si ' + (ok ? 'okc' : 'bad')} /><div className="st"><b>{a}</b><small>{b}</small></div></div>;
  return (
    <div className="center">
      {s === 'run' ? <div className="spin" /> : <Icon name="shield" size={56} className="si" />}
      <p className="sinfo c">{s === 'idle' ? 'Check your browser’s security settings in one tap.' : s === 'run' ? 'Checking…' : 'Check complete'}</p>
      {s !== 'run' && <button className="bigbtn rip press" onClick={run}>{s === 'idle' ? 'Check now' : 'Check again'}</button>}
      {s === 'done' && (
        <div className="full">
          {R(st.safeBrowsing !== 'none', 'Safe Browsing', st.safeBrowsing === 'none' ? 'Turned off' : 'Turned on')}
          {R(st.javascript !== false, 'JavaScript', st.javascript !== false ? 'Allowed' : 'Blocked')}
          {R(st.thirdPartyCookies !== 'allow', 'Third-party cookies', st.thirdPartyCookies !== 'allow' ? 'Blocked or limited' : 'Allowed')}
          {R(true, 'Passwords', 'Stored on this device only')}
          {R(true, 'Updates', 'Web content updates through Android System WebView')}
        </div>
      )}
    </div>
  );
}

function HomePage({ st }) {
  const [url, setUrl] = useState(st.homepageUrl || '');
  const custom = !!st.homepageUrl;
  const save = () => { const v = url.trim(); up('homepageUrl', v ? (/^https?:\/\//i.test(v) ? v : 'https://' + v) : ''); };
  return (
    <div>
      <div className="srow rip" role="switch" aria-checked={!!st.homepage} onClick={() => up('homepage', !st.homepage)}><div className="st"><b>Homepage</b><small>{st.homepage ? 'On' : 'Off'}</small></div><Switch on={!!st.homepage} /></div>
      {st.homepage && (
        <>
          <Radio on={!custom} onChange={() => { setUrl(''); up('homepageUrl', ''); }} label="New tab page" />
          <Radio on={custom} onChange={() => { if (!custom) up('homepageUrl', 'https://www.google.com'); setUrl(st.homepageUrl || 'https://www.google.com'); }} label="Enter custom web address">
            {custom && <input className="fld inl" value={url} inputMode="url" placeholder="https://example.com" onClick={(e) => e.stopPropagation()} onChange={(e) => setUrl(e.target.value)} onBlur={save} />}
          </Radio>
        </>
      )}
    </div>
  );
}

function AccessPage({ st }) {
  return (
    <div>
      <div className="sh">Text scaling</div>
      <div className="srow"><input type="range" min="50" max="200" step="5" value={st.textScale} onChange={(e) => up('textScale', +e.target.value)} /><b className="pct">{st.textScale}%</b></div>
      <div className="prev"><b>Preview</b><p>This is how text looks in ZBrowser at {st.textScale}%.</p></div>
      <div className="srow rip" role="switch" aria-checked={!!st.forceZoom} onClick={() => up('forceZoom', !st.forceZoom)}><div className="st"><b>Force enable zoom</b><small>Pinch to zoom on all sites</small></div><Switch on={!!st.forceZoom} /></div>
      <button className="tbtn rip" style={{ margin: '0 12px' }} onClick={() => up('textScale', 100)}>Reset</button>
    </div>
  );
}

function AllSites() {
  const history = useStore((s) => s.history);
  const hosts = {};
  history.forEach((h) => { const k = shortHost(h.url); hosts[k] = (hosts[k] || 0) + 1; });
  const list = Object.entries(hosts).sort((a, b) => b[1] - a[1]).slice(0, 100);
  if (!list.length) return <Empty icon="globe" text="No sites yet" />;
  return (
    <div className="ocard">
      {list.map(([h, n]) => (
        <div key={h} className="orow">
          <Favicon url={'https://' + h} size={22} />
          <div className="ot"><div className="o1">{h}</div><div className="o2">{n} {n === 1 ? 'page' : 'pages'} visited</div></div>
          <button className="ibtn rip" aria-label="Clear site data" onClick={() => { set((s) => ({ history: s.history.filter((x) => shortHost(x.url) !== h) })); toast('Cleared history for ' + h); }}><Icon name="trash" size={20} /></button>
        </div>
      ))}
    </div>
  );
}

function YouPage({ st }) {
  return (
    <div>
      <div className="center"><span className="avatar">{(st.profileName || 'G')[0].toUpperCase()}</span></div>
      <div style={{ padding: '0 20px' }}><input className="fld" value={st.profileName} placeholder="Profile name" onChange={(e) => up('profileName', e.target.value)} /></div>
      <div className="sinfo">No account needed. Tabs, bookmarks, history and settings are stored on this device only.</div>
      <div className="srow rip" onClick={() => openTab({ url: 'https://myaccount.google.com' })}><Icon name="globe" className="si" /><div className="st"><b>Manage your Google Account</b></div></div>
    </div>
  );
}

function About() {
  const [i, setI] = useState({});
  useEffect(() => { zw.info().then(setI).catch(() => {}); }, []);
  const R = (a, b) => <div className="srow"><div className="st"><b>{a}</b><small>{b || '—'}</small></div></div>;
  const A = (a, u) => <div className="srow rip" onClick={() => openTab({ url: u })}><div className="st"><b>{a}</b></div></div>;
  return (
    <div>
      {R('Application version', 'ZBrowser 1.0.0')}{R('WebView version', i.webview)}{R('Android version', i.android)}{R('Device', i.model)}{R('Build', i.build)}
      <div className="sh">Legal</div>
      {A('Terms of Service', 'https://policies.google.com/terms')}{A('Privacy Policy', 'https://policies.google.com/privacy')}{A('Source code', 'https://github.com/jssrll01/zbrowser')}
      <div className="sinfo">ZBrowser is an independent browser built on Android System WebView. Chrome and Google are trademarks of Google LLC.</div>
    </div>
  );
}

function Special({ cur, st }) {
  switch (cur.p) {
    case 'pick': return <PickPage it={cur.it} st={st} />;
    case 'engine': return <div>{Object.entries(ENGINES).map(([k, e]) => <Radio key={k} on={st.searchEngine === k} onChange={() => up('searchEngine', k)} label={e.name} />)}</div>;
    case 'addressbar': return <AddressBarPage st={st} />;
    case 'safety': return <SafetyPage st={st} />;
    case 'homepage': return <HomePage st={st} />;
    case 'access': return <AccessPage st={st} />;
    case 'allsites': return <AllSites />;
    case 'you': return <YouPage st={st} />;
    case 'about': return <About />;
    default: return null;
  }
}

export default function Settings() {
  const st = useStore((s) => s.settings);
  const [stack, setStack] = useState([{ p: 'main' }]);
  const cur = stack[stack.length - 1];
  const pop = () => (stack.length > 1 ? setStack((s) => s.slice(0, -1)) : goBackScreen());
  useBack(stack.length > 1, pop);
  const push = (e) => setStack((s) => [...s, e]);
  const page = PAGES[cur.p];
  const title = cur.p === 'pick' ? cur.it.title : page ? page.title : TITLES[cur.p];
  return (
    <div className="screen sett">
      <Head title={title} onBack={pop} />
      <div className="sbody" key={stack.length + cur.p}>
        {page ? page.items.map((it, i) => <Item key={i} it={it} st={st} push={push} />) : <Special cur={cur} st={st} />}
      </div>
    </div>
  );
}
