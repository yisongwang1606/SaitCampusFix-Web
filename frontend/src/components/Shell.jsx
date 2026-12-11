import { useState } from 'react';
import { HelpButton, HelpDialog } from './Primitives.jsx';
import { profiles } from '../data/fixtures.js';
import { FileText, ListChecks, Clock3, Settings2, CircleHelp } from 'lucide-react';

const navigation = [['queue', 'Repair queue', FileText], ['close', 'Close requests', ListChecks], ['activity', 'Activity', Clock3], ['demo', 'Demo controls', Settings2]];

function Navigation({ desk, view, setView, canClose }) {
  const entries = navigation.filter(([key]) => key !== 'close' || canClose);
  const [helpOpen, setHelpOpen] = useState(false);
  return <>
    <nav className="main-nav" aria-label="Main navigation">
      {entries.map(([key, label, Icon]) => <button key={key} disabled={desk.pending} aria-current={view === key ? 'page' : undefined} onClick={() => setView(key)}><Icon size={22} strokeWidth={1.6} aria-hidden="true" /><span>{label}</span></button>)}
      {desk.actor.role !== 'Reporter' && (
        <button type="button" aria-haspopup="dialog" onClick={() => setHelpOpen(true)}>
          <CircleHelp size={22} strokeWidth={1.6} aria-hidden="true" /><span>Help</span>
        </button>
      )}
    </nav>
    {helpOpen && <HelpDialog role={desk.actor.role} onClose={() => setHelpOpen(false)} />}
  </>;
}

export function Shell({ desk, view, setView, canClose, children }) {
  return <div className="app-shell home-shell">
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <header className="app-header">
      <div className="brand"><img className="brand-icon" src="/assets/tech/sait-catalyst-white.svg" alt="SAIT" width="28" height="28" /><div className="brand-copy"><span className="wordmark">SaitCampus<span>Fix</span></span><span className="brand-description">Campus repair desk</span></div></div>
      <Navigation desk={desk} view={view} setView={setView} canClose={canClose} />
      <div className="identity">
        <div className="role-control"><label htmlFor="demo-role">Role</label><select id="demo-role" value={desk.actor.role} disabled={desk.pending} onChange={e => desk.switchActor(e.target.value)}>{Object.keys(profiles).map(role => <option key={role}>{role}</option>)}</select></div>
        <div className="profile-row"><div className="avatar" aria-hidden="true">{desk.actor.initials}</div>
        {desk.actor.role === 'Dispatcher' ? <span className="profile-name" aria-label="Dispatcher demo">{desk.actor.initials}</span> : <div className="profile-control"><label htmlFor="demo-profile" className="sr-only">Profile</label><select id="demo-profile" value={desk.actor.id} disabled={desk.pending} onChange={e => desk.switchActor(desk.actor.role, e.target.value)}>{profiles[desk.actor.role].map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>}</div>
      </div>
    </header>
    <div className="app-content">{desk.actor.role === 'Reporter' && <div className="help-bar"><HelpButton /></div>}{children}</div>
  </div>;
}
