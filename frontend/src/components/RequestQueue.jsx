import { Search, Plus, Circle } from 'lucide-react';
import { statuses } from '../data/fixtures.js';
import { Button, CheckInput } from './Primitives.jsx';
export function RequestQueue({ rows, selectedId, onSelect, search, setSearch, status, setStatus, actor, onCreate, hidden, closing, selected, toggle, onOverview, onReview, busy }) {
  return <aside className={`queue ${hidden ? 'mobile-hidden' : ''}`} aria-label="Repair request queue">
    <div className="queue-filters">
      <label htmlFor="request-search">Search requests</label>
      <div className="search"><input id="request-search" placeholder="Search requests" value={search} onChange={e => setSearch(e.target.value)} type="search" /><Search size={22} aria-hidden="true" /></div>
      <label htmlFor="status-filter">Status</label><select id="status-filter" value={status} onChange={e => setStatus(e.target.value)}><option>All requests</option>{actor.role === 'Dispatcher' && <option>All open requests</option>}{statuses.map(s => <option key={s}>{s}</option>)}</select>
      {actor.role === 'Dispatcher' && <div className="queue-actions"><Button onClick={onOverview}>Queue overview</Button>
        {closing && <Button variant="primary" disabled={!selected.size || busy} onClick={onReview}>Close {selected.size}</Button>}</div>}
      {actor.role === 'Reporter' && <Button onClick={onCreate} variant="primary" className="new-request"><Plus size={18} aria-hidden="true" />New request</Button>}
    </div>
    <div className="queue-results" role="region" aria-label="Repair requests" tabIndex={0}>
      <ul className="request-list">{rows.map(r => {
        const selectable = closing && r.status !== 'Closed';
        return <li key={r.id} className={selectable ? 'selectable-row' : ''}>
          {selectable && <label className="queue-select"><CheckInput aria-label={`Select ${r.id}`} checked={selected.has(r.id)} disabled={busy} onChange={() => toggle(r.id)} /></label>}
          <button className={`request-row ${selectedId === r.id ? 'selected' : ''}`} aria-current={selectedId === r.id ? 'true' : undefined} title={`Status: ${r.status}`} onClick={() => onSelect(r.id)}>
            {!selectable && <Circle size={12} className="queue-dot" data-status={r.status} aria-hidden="true" />}
            <strong>{r.id}</strong><span>{r.title}</span><span className="row-location"><span>{r.building}</span>{r.room && <span className="row-room">{r.room}</span>}</span>
          </button>
        </li>;
      })}</ul>
      {!rows.length && <p className="empty-state">No matching requests.</p>}
    </div>
  </aside>;
}
