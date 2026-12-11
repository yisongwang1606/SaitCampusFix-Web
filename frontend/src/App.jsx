import { Welcome } from './components/ReporterHelp.jsx';
import { useState } from 'react';
import { buildings as campusBuildings } from './data/fixtures.js';
import { compareRequests } from './domain/queue.js';
import { BatchReview, QueueOverview } from './components/QueueOverview.jsx';
import { ClosureReceipts } from './components/ClosureReceipts.jsx';
import { LoaderCircle } from 'lucide-react';
import { useDesk } from './hooks/useApiDesk.js';
import { Shell } from './components/Shell.jsx';
import { RequestQueue } from './components/RequestQueue.jsx';
import { RequestDetail } from './components/RequestDetail.jsx';
import { Activity, DemoControls } from './components/SecondaryViews.jsx';
import { NewRequestForm } from './components/WorkflowForms.jsx';
import { Alert, Button } from './components/Primitives.jsx';

function Workspace({ desk }) {
  const dispatcher = desk.actor.role === 'Dispatcher';
  const [view, setView] = useState('queue');
  const closing = dispatcher && view === 'close';
  const [overview, setOverview] = useState(dispatcher);
  const [building,setBuilding] = useState('');
  const [sort,setSort] = useState('newest');
  const [picked,setPicked] = useState(new Set());
  const [review,setReview] = useState(null);
  const [receipt,setReceipt] = useState(null);
  const selection = desk.visible.filter(r => picked.has(r.id) && r.status !== 'Closed');
  const selected = new Set(selection.map(r => r.id));
  const buildings = [...new Set([...campusBuildings,...desk.visible.map(r => r.building)])];
  function toggle(id) {
    setPicked(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  function choose(records) { setPicked(new Set(records.map(r => r.id))); }
  function openOverview() { setOverview(true); setShowDetail(true); }
  const [selectedId, setSelectedId] = useState(desk.visible[0]?.id ?? null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(dispatcher ? 'All open requests' : 'All requests');
  const [showDetail, setShowDetail] = useState(false);
  const [creating, setCreating] = useState(() => desk.actor.id==='REP-002' && new URLSearchParams(window.location.search).get('intake')==='1');
  const welcomeKey = 'campusfix:welcome:' + desk.actor.id;
  const [welcome, setWelcome] = useState(() => {
    if (desk.actor.role !== 'Reporter' || creating) return false;
    try { return new URLSearchParams(location.search).get('help') === '1' || !localStorage.getItem(welcomeKey); }
    catch { return true; }
  });
  function dismissWelcome() {
    setWelcome(false);
    try { localStorage.setItem(welcomeKey, 'seen'); } catch { /* Remember only for this session. */ }
    const url = new URL(location.href);
    url.searchParams.delete('help');
    if (url.href !== location.href) history.replaceState(null, '', url);
  }
  function closeCreate() {
    setCreating(false);
    const url=new URL(window.location.href);
    if (url.searchParams.has('intake')) {
      url.searchParams.delete('intake');
      window.history.replaceState(null,'',url);
    }
  }
  const rows = desk.visible.filter(r => (!building || r.building === building) && (status === 'All requests' || (status === 'All open requests' && r.status !== 'Closed') || r.status === status) && `${r.id} ${r.title} ${r.building} ${r.room}`.toLowerCase().includes(search.trim().toLowerCase()));
  if (dispatcher) rows.sort((a, b) => compareRequests(a, b, sort));
  const record = rows.find(r => r.id === selectedId) ?? rows[0];
  function select(id, clearFilters = false) {
    if (desk.pending) return;
    if (clearFilters) { setSearch(''); setStatus('All requests'); setBuilding(''); }
    setOverview(false); setSelectedId(id); if (!closing) setView('queue'); setShowDetail(true);
    requestAnimationFrame(() => {
      const detail = document.getElementById('request-detail');
      detail?.focus({ preventScroll: true });
      if (window.matchMedia('(max-width: 760px)').matches) detail?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }
  function navigate(next) {
    if (welcome) dismissWelcome();
    if (next === 'close' && !dispatcher) return;
    if (closing && next !== 'close') choose([]);
    if (next === 'close' && status === 'Closed') setStatus('All open requests');
    setView(next);
    if (next === 'queue' || next === 'close') {
      setOverview(dispatcher);
      setShowDetail(false);
    }
  }
  function reviewRepairs(records) {
    if (closing) choose(records);
    setReview(records);
  }
  return <Shell desk={desk} view={view} setView={navigate} canClose={dispatcher}>
    {desk.warning && <div className="storage-warning"><Alert>{desk.warning}<div className="actions"><Button onClick={desk.reload} disabled={desk.loading}>Retry connection</Button></div></Alert></div>}
    {desk.loading && <p className="connection-loading" role="status"><LoaderCircle size={18} className="spin" aria-hidden="true" />Loading requests…</p>}
    {dispatcher && desk.connected && <ClosureReceipts desk={desk} latest={receipt} onReceipt={setReceipt} />}
    {welcome && view === 'queue' ? <Welcome onStart={() => setCreating(true)} onSkip={dismissWelcome} /> :
    view === 'queue' || closing ? <main id="main-content" tabIndex={-1} className="workspace"><RequestQueue rows={rows} selectedId={overview ? null : record?.id} onSelect={select} search={search} setSearch={setSearch} status={status} setStatus={setStatus} actor={desk.actor} onCreate={() => setCreating(true)} hidden={showDetail} closing={closing} selected={selected} toggle={toggle} onOverview={openOverview} busy={desk.pending} onReview={() => setReview(selection)} />
    {overview && dispatcher ? <QueueOverview desk={desk} rows={rows} buildings={buildings} building={building} setBuilding={setBuilding}
      sort={sort} setSort={setSort} closing={closing} selection={selection} choose={choose} clear={() => choose([])} openReview={reviewRepairs}
      openRequest={id => select(id, !rows.some(row => row.id === id))}
      mobile={showDetail} back={() => setShowDetail(false)} /> : <RequestDetail key={record?.id ?? 'empty'} record={record} desk={desk} rows={rows} onSelect={select} onBack={() => { setShowDetail(false); requestAnimationFrame(() => document.getElementById('request-search')?.focus()); }} show={showDetail} />}</main>
      : view === 'activity' ? <Activity desk={desk} onSelect={id => select(id, true)} /> : <DemoControls desk={desk} selectedId={record?.id ?? selectedId} />}
    {review && <BatchReview records={review} desk={desk} closing={closing} onCancel={() => setReview(null)} onRemove={id => {
      const remaining = review.filter(row => row.id !== id);
      setReview(remaining.length ? remaining : null);
      if (closing) choose(remaining);
    }} onClosed={result => {setReceipt(result); setReview(null); navigate('queue');}} />}
    {creating && <NewRequestForm desk={desk} onClose={closeCreate} onCreated={id => { if (welcome) dismissWelcome(); closeCreate(); select(id, true); }} />}
  </Shell>;
}

export default function App() {
  const desk = useDesk();
  return <Workspace key={`${desk.actor.role}:${desk.actor.id}:${desk.epoch}`} desk={desk} />;
}
