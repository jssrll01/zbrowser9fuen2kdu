import { memo } from 'react';
import { Icon } from './Icons.jsx';
import { useLongPress } from './Ui.jsx';
import { stopTab, reloadTab, voiceSearch, openLens } from '../lib/engine.js';
import { ENGINES, shortHost } from '../lib/url.js';

export const AddressBar = memo(function AddressBar({ tab, engine, onOpen, onToggle }) {
  const ntp = !tab.url;
  const lp = useLongPress(onToggle);
  return (
    <div className="abar rip" role="button" tabIndex={0} onClick={onOpen} {...lp}>
      {ntp ? <Icon name="search" className="ab-i" /> : tab.ssl === 'insecure' ? <Icon name="warning" className="ab-i bad" /> : <Icon name="tune" className="ab-i" />}
      <span className={'ab-t' + (ntp ? ' ph' : '')}>{ntp ? 'Search ' + ((ENGINES[engine] || ENGINES.google).name) + ' or type URL' : shortHost(tab.url)}</span>
      {ntp ? (
        <>
          <button className="ibtn rip sm" aria-label="Voice search" onClick={(e) => { e.stopPropagation(); voiceSearch(); }}><Icon name="mic" /></button>
          <button className="ibtn rip sm" aria-label="Search with your camera" onClick={(e) => { e.stopPropagation(); openLens(); }}><Icon name="lens" /></button>
        </>
      ) : (
        <button className="ibtn rip sm" aria-label={tab.loading ? 'Stop' : 'Reload'} onClick={(e) => { e.stopPropagation(); if (tab.loading) stopTab(tab.id); else reloadTab(tab.id); }}>
          <Icon name={tab.loading ? 'close' : 'refresh'} />
        </button>
      )}
    </div>
  );
});
