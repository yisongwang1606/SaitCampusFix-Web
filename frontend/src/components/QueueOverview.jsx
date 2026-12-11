import { useState } from 'react';
import { Button, CheckInput, Field, Modal } from './Primitives.jsx';
import { QueueBriefing } from './QueueBriefing.jsx';
import { buildingCounts, repairIssue } from '../domain/queue.js';

function BuildingChart({ rows, buildings }) {
  const counts = buildingCounts(rows, buildings);
  const total = counts.reduce((sum, [, n]) => sum + n, 0);
  const longLabels = counts.some(([name]) => name.length > 28);
  const max = Math.max(1, ...counts.map(([, n]) => n));
  return <section className="queue-panel" aria-labelledby="chart-title">
    <p className="panel-label">Queue overview</p>
    <h2 id="chart-title">How many open repairs are in each building?</h2>
    <p className="panel-caption">Current filters · {total} open</p>
    <div className={longLabels ? "building-chart long-labels" : "building-chart"} aria-hidden="true">
      {counts.map(([name, n]) => <div className="chart-row" key={name}>
        <span className="chart-building">{name}</span>
        <div className="bar-track"><div className="bar-fill" style={{width: `${n * 100 / max}%`}} /></div>
        <strong>{n}</strong>
      </div>)}
    </div>
    <table className="counts-table"><caption className="sr-only">Open repairs by building for the current filters</caption>
      <thead><tr><th scope="col">Building</th><th scope="col">Open</th></tr></thead>
      <tbody>{counts.map(([name, n]) => <tr key={name}><th scope="row">{name}</th><td>{n}</td></tr>)}</tbody>
    </table>
  </section>;
}

export function QueueOverview({ desk, rows, buildings, building, setBuilding, sort, setSort,
    closing, selection, choose, clear, openReview, openRequest, mobile, back }) {
  const ready = rows.filter(row => !repairIssue(row));
  return <section className={`detail queue-overview ${mobile ? '' : 'mobile-hidden'}`} aria-label="Queue overview" id="request-detail" tabIndex={-1}>
    <header className="detail-hero">
      <span className="request-id">REPAIR DESK</span>
    <h1>{closing ? 'Close requests' : 'Repair queue'}</h1></header>
    <Button className="overview-back" onClick={back}>Back to request list</Button>
    <section className="queue-panel queue-description"><h2 className="panel-label">Description</h2>
      <p>{closing ? 'Select requests in the queue, then review the evidence before closing them.' : 'Track campus repairs and check which ones need attention.'}</p></section>
    <div className="queue-panel overview-filters">
      <label>Building<select value={building} onChange={e => setBuilding(e.target.value)}>
        <option value="">All buildings</option>{buildings.map(b => <option key={b}>{b}</option>)}
      </select></label>
      <div><span className="panel-label">Results</span><strong>{rows.length} {rows.length === 1 ? 'result' : 'results'}</strong></div>
      <label>Sort order<select value={sort} onChange={e => setSort(e.target.value)}>
        <option value="newest">Newest first</option>
        <option value="priority">Highest priority first</option>
      </select></label>
      {closing && <Button disabled={!ready.length || desk.pending} onClick={() => choose(ready)}>Select ready ({ready.length})</Button>}
    </div>
    {desk.connected ? <div className="overview-panels">
      <BuildingChart rows={rows} buildings={building ? [building] : buildings} />
      {!closing && (desk.loading ? <section className="queue-panel" role="status">Updating the queue briefing…</section> :
        <QueueBriefing records={desk.visible} openRequest={openRequest} refresh={desk.reload} mobile={mobile}/>)}
    </div> : <p role="status">{desk.loading ? 'Loading queue overview…' : 'Connect to the repair desk to view the queue overview.'}</p>}
    {closing && selection.length > 0 && <div className="queue-panel selection-strip"><strong>{selection.length} selected</strong>
      <Button disabled={desk.pending} onClick={clear}>Clear selection</Button><Button variant="primary" disabled={desk.pending} onClick={() => openReview(selection)}>Close {selection.length}</Button></div>}
  </section>;
}

export function BatchReview({ records, desk, closing, onRemove, onCancel, onClosed }) {
  const [draft, setDraft] = useState({ evidence:false, identity:false, note:'' });
  const [batchId] = useState(() => crypto.randomUUID());
  const [error, setError] = useState('');
  const blocked = records.some(row => repairIssue(row));
  const update = (key,value) => setDraft(old => ({...old,[key]:value}));
  return <Modal title={`Review ${records.length} selected ${records.length === 1 ? 'repair' : 'repairs'}`} busy={desk.pending} onClose={onCancel}>
    <form className="batch-review" onSubmit={async e => {
      e.preventDefault();
      try {
        setError('');
        const receipt = await desk.changeBatch({id:batchId, items:records.map(({id,revision}) => ({id,revision})), draft});
        onClosed(receipt);
      } catch (ex) { setError([ex.message, ...Object.values(ex.fields ?? {})].join(' ')); }
    }}>
      <p>Check each repair before closing. Reporter emails wait for the 10-second undo window.</p>
      <ul className="review-items">{records.map(row => <li key={row.id}>
        <div className="review-line"><strong>{row.id}</strong><button type="button" disabled={desk.pending} className="text-button" aria-label={`Remove ${row.id}`} onClick={() => onRemove(row.id)}>Remove</button></div>
        <p>{row.title} · {row.building} · {row.room || 'Room missing'}</p>
        <p><b>Evidence</b> {row.repairNote || 'Missing'}</p><p><b>Public update</b> {row.publicSummary || 'Missing'}</p>
        {repairIssue(row) && <p className="field-error">Keep open · {repairIssue(row)}</p>}
      </li>)}</ul>
      <div className="check-field"><label><CheckInput required checked={draft.evidence} onChange={e => update('evidence',e.target.checked)} />Evidence reviewed for every repair</label></div>
      <div className="check-field"><label><CheckInput required checked={draft.identity} onChange={e => update('identity',e.target.checked)} />Request IDs and locations checked</label></div>
      <Field label="Verification note" required>{attrs => <textarea {...attrs} required maxLength={1200} value={draft.note} onChange={e => update('note',e.target.value)} rows={2} />}</Field>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="actions"><Button type="submit" variant="primary" busy={desk.pending} disabled={blocked || !records.length || !draft.note.trim() || !draft.evidence || !draft.identity || !desk.connected}>Close {records.length}</Button><Button onClick={onCancel} disabled={desk.pending}>{closing ? 'Back to selection' : 'Back to overview'}</Button></div>
    </form>
  </Modal>;
}
