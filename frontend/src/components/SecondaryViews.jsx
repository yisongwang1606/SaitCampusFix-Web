import { useState } from 'react';
import { Alert, Button, CheckInput, Modal } from './Primitives.jsx';
import { RepairObservations } from './RepairObservations.jsx';

export function Activity({ desk, onSelect }) {
  const events = desk.visible.flatMap(r => r.history.map((h, index) => ({ ...h, id: r.id, index }))).sort((a, b) => b.at.localeCompare(a.at));
  return <main id="main-content" tabIndex={-1} className="secondary-view"><h1>Activity</h1>{(desk.actor.role === 'Reporter' || desk.actor.role === 'Dispatcher') && <RepairObservations actor={desk.actor} />}<ol className="activity-list">{events.map(event => <li key={`${event.id}:${event.index}`}><div><button className="text-button" onClick={() => onSelect(event.id)}>{event.id}</button><time dateTime={event.at}>{new Date(event.at).toLocaleString()}</time></div><p>{event.action}</p>{desk.actor.role === 'Dispatcher' && <span className="helper">{event.by} · {event.public ? 'Public update' : 'Internal update'}</span>}</li>)}</ol>{!events.length && <p>No activity yet.</p>}</main>;
}

export function DemoControls({ desk, selectedId }) {
  const [resetOpen, setResetOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(null);
  return <main id="main-content" tabIndex={-1} className="secondary-view"><h1>Demo controls</h1>
    {message && <Alert success>{message}</Alert>}{error && <Alert>{error.message}</Alert>}
    <section className="demo-section"><h2>Save failure and recovery</h2><p>Next save fails once. Your draft is kept for retry.</p><label className="demo-toggle"><CheckInput checked={desk.failure} disabled={desk.pending} onChange={e => desk.setSimulatedFailure(e.target.checked)} />Fail the next save once</label></section>
    <section className="demo-section"><h2>Revision conflict</h2><p>Start a draft, increase the revision, then try saving.</p><Button disabled={desk.pending || !selectedId || desk.actor.role !== 'Dispatcher'} onClick={async () => { setError(null); try { await desk.conflict(selectedId); setMessage(`${selectedId}: revision increased. Draft kept.`); } catch (e) { setError(e); } }}>Increase revision of {selectedId || 'selected request'}</Button></section>
    <section className="demo-section"><h2>Restore synthetic examples</h2><p>Replaces all eight demo requests, history and local drafts. Affects every browser.</p><Button disabled={desk.pending || desk.actor.role !== 'Dispatcher'} onClick={() => setResetOpen(true)}>Reset demo data</Button></section>
    <section className="demo-section"><h2>Try the workflow</h2><p>Ready: FIX-0001–0003. Incomplete: FIX-0004 (checks), FIX-0005 (summary), FIX-0041 (location).</p></section>
    {resetOpen && <Modal title="Reset this demo database?" busy={desk.pending} onClose={() => setResetOpen(false)}><p>Delete all demo changes, history and local drafts, and restore the eight examples?</p><div className="actions"><Button variant="primary" busy={desk.pending} onClick={async () => { try { await desk.reset(); setResetOpen(false); setMessage('Demo examples restored.'); } catch (e) { setError(e); setResetOpen(false); } }}>{desk.pending ? 'Restoring…' : 'Restore examples'}</Button><Button disabled={desk.pending} onClick={() => setResetOpen(false)}>Cancel</Button></div></Modal>}
  </main>;
}
