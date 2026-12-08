import { memo } from 'react';
import { reloadTab } from '../lib/engine.js';
import { shortHost } from '../lib/url.js';

const CANT = 'This site can’t be reached';
const TXT = {
  ERR_INTERNET_DISCONNECTED: ['No internet', null, ['Checking the network cables, modem and router', 'Reconnecting to Wi‑Fi']],
  ERR_NAME_NOT_RESOLVED: [CANT, (h) => h + '’s server IP address could not be found.', ['Checking the connection', 'Checking the proxy, firewall and DNS configuration']],
  ERR_CONNECTION_TIMED_OUT: [CANT, (h) => h + ' took too long to respond.', ['Checking the connection', 'Checking the proxy and the firewall']],
  ERR_CONNECTION_REFUSED: [CANT, (h) => h + ' refused to connect.', ['Checking the connection', 'Checking the proxy and the firewall']],
  ERR_BLOCKED_BY_RESPONSE: [CANT, (h) => h + ' refused to connect.', ['Checking the connection', 'Checking the proxy and the firewall']],
  ERR_CERT_AUTHORITY_INVALID: ['Your connection is not private', (h) => 'Attackers might be trying to steal your information from ' + h + '.', ['Reloading the page later', 'Checking the date and time on your device']]
};

export const ErrorPage = memo(function ErrorPage({ tab }) {
  const e = tab.error || {};
  const host = shortHost(e.url || tab.url);
  const [title, msg, tips] = TXT[e.code] || [CANT, (h) => 'There was a problem loading ' + h + '.', ['Checking the connection']];
  return (
    <div className="err">
      <svg viewBox="0 0 64 64" width="72" height="72" className="err-i" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 6h26l12 12v40H14z" /><path d="M40 6v12h12" /><circle cx="27" cy="34" r="1.5" fill="currentColor" /><circle cx="39" cy="34" r="1.5" fill="currentColor" /><path d="M26 46c4-4 8-4 12 0" />
      </svg>
      <h1>{title}</h1>
      {msg && <p>{msg(host)}</p>}
      <p className="err-try">Try:</p>
      <ul>{tips.map((t) => <li key={t}>{t}</li>)}</ul>
      <p className="err-code">{e.code || 'ERR_FAILED'}</p>
      <button className="err-btn rip press" onClick={() => reloadTab(tab.id)}>Reload</button>
    </div>
  );
});
