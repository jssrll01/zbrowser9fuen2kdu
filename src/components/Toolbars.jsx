import { memo } from 'react';
import { Icon } from './Icons.jsx';
import { IconBtn, TabCount } from './Ui.jsx';
import { openTab, goHome, goBackTab, goForwardTab, showTabs, openOverlay } from '../lib/engine.js';

export const BottomBar = memo(function BottomBar({ tab, count }) {
  const ntp = !tab.url;
  return (
    <nav className="bbar">
      {ntp ? (
        <IconBtn icon="home" label="Home" onClick={() => goHome(tab.id)} />
      ) : (
        <>
          <IconBtn icon="back" label="Back" disabled={!tab.canBack && !tab.fromNtp} onClick={() => goBackTab(tab.id)} />
          <IconBtn icon="forward" label="Forward" disabled={!tab.canForward} onClick={() => goForwardTab(tab.id)} />
        </>
      )}
      <button className="bplus rip press" aria-label="New tab" onClick={() => openTab({ incognito: tab.incognito })}><Icon name="add" /></button>
      <TabCount n={count} onClick={showTabs} />
      <IconBtn icon="more" label="Menu" onClick={() => openOverlay('PageMenu', { ntp })} />
    </nav>
  );
});
