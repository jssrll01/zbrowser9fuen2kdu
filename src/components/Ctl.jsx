import { memo } from 'react';
import { Icon } from './Icons.jsx';
import { IconBtn } from './Ui.jsx';

export const Switch = memo(function Switch({ on }) { return <span className={'sw' + (on ? ' on' : '')}><i /></span>; });
const Tick = () => <svg viewBox="0 0 24 24"><path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" /></svg>;
export const CheckBox = ({ on, small }) => <span className={'chk' + (small ? ' sm' : '') + (on ? ' on' : '')}><Tick /></span>;
export const Chk = ({ on, onChange, label, sub }) => (
  <div className="chkrow rip" role="checkbox" aria-checked={!!on} onClick={() => onChange(!on)}>
    <CheckBox on={on} /><span className="ct"><b>{label}</b>{sub && <small>{sub}</small>}</span>
  </div>
);
export const Radio = ({ on, onChange, label, sub, children }) => (
  <div className="radrow rip" role="radio" aria-checked={!!on} onClick={onChange}>
    <span className={'rad' + (on ? ' on' : '')}><i /></span>
    <span className="ct"><b>{label}</b>{sub && <small>{sub}</small>}{children}</span>
  </div>
);
export function Head({ title, onBack, children }) {
  return <div className="head"><IconBtn icon="back" label="Back" onClick={onBack} /><h1>{title}</h1>{children}</div>;
}
export const Empty = ({ icon, text }) => <div className="empty"><Icon name={icon} size={56} /><p>{text}</p></div>;
