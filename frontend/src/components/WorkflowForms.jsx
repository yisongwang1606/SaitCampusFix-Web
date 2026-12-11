import { RequestReview } from './ReporterHelp.jsx';
import { useState } from 'react';
import { CheckCircle2, AlertCircle, SquareCheckBig, SlidersHorizontal, ChevronRight } from 'lucide-react';
import { closureProblems, DeskError } from '../domain/workflow.js';
import { useDraft } from '../hooks/useDraft.js';
import { writeDraft } from '../services/storage.js';
import { profiles, buildings } from '../data/fixtures.js';
import { Alert, Button, CheckInput, Field, Modal } from './Primitives.jsx';
import { RepairAssistant } from './RepairAssistant.jsx';

function DraftWarning({ stored }) { return stored ? null : <p role="status" className="field-error">Draft not stored. Keep this tab open.</p>; }
function ErrorSummary({ error }) { return error ? <Alert><p>{error.message}</p>{Object.entries(error.fields ?? {}).filter(([k]) => ['repair', 'summary', 'location'].includes(k)).map(([k, message]) => <p key={k}>{message}</p>)}</Alert> : null; }

export function ClosureForm({ record, desk }) {
  const [draft, update, stored] = useDraft(`close:${desk.actor.id}:${record.id}`, { evidence: false, identity: false, note: record.id === 'FIX-0001' ? 'Checked hinge repair and door movement.' : '', revision: record.revision });
  const revision = draft.revision;
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [kept, setKept] = useState(false);
  function begin(event) {
    event.preventDefault(); setKept(false);
    const fields = closureProblems(record, draft);
    if (Object.keys(fields).length) { setError(new DeskError('Complete the checks below.', fields)); return; }
    setError(null); setConfirm(true);
  }
  async function finish() {
    setError(null);
    try { await desk.save(record.id, revision, 'close', draft); update({ evidence: false, identity: false, note: '', revision: revision + 1 }); setConfirm(false); }
    catch (e) { setError(e); }
  }
  function reviewLatest() { update({ revision: record.revision }); setError(null); }
  return <section className="verify-section"><h2><SquareCheckBig aria-hidden="true" />Verify repair</h2>
    <form onSubmit={begin} noValidate>
      {!confirm && <ErrorSummary error={error} />}
      {kept && <p className="inline-status" role="status"><CheckCircle2 size={18} aria-hidden="true" />Request kept open.</p>}
      <div className="check-field"><label><CheckInput checked={draft.evidence} onChange={e => update({ evidence: e.target.checked })} aria-invalid={Boolean(error?.fields?.evidence)} aria-describedby={error?.fields?.evidence ? 'evidence-error' : undefined} />Evidence reviewed</label>{error?.fields?.evidence && <p className="field-error" id="evidence-error"><AlertCircle size={16} aria-hidden="true" />{error.fields.evidence}</p>}</div>
      <div className="check-field"><label><CheckInput checked={draft.identity} onChange={e => update({ identity: e.target.checked })} aria-invalid={Boolean(error?.fields?.identity)} aria-describedby={error?.fields?.identity ? 'identity-error' : undefined} />Request and location checked</label>{error?.fields?.identity && <p className="field-error" id="identity-error"><AlertCircle size={16} aria-hidden="true" />{error.fields.identity}</p>}</div>
      <Field label="Verification note" required error={error?.fields?.note}>{attrs => <textarea {...attrs} required placeholder="What did you check?" value={draft.note} onChange={e => update({ note: e.target.value })} maxLength={1200} rows={3} />}</Field>
      <DraftWarning stored={stored} />
      {error?.code === 'CONFLICT' && !confirm && <Button onClick={reviewLatest} type="button">I reviewed revision {record.revision}</Button>}
      <div className="actions"><Button variant="primary" type="submit" disabled={desk.pending}>Verify and close</Button><Button type="button" disabled={desk.pending} onClick={() => { setKept(true); setError(null); }}>Keep open</Button></div>
    </form>
    {confirm && <Modal title={`Close ${record.id}?`} onClose={() => { setConfirm(false); setError(null); }} busy={desk.pending}>
      <dl className="confirmation-data"><dt>Location</dt><dd>{record.building} · {record.room}</dd><dt>Repair evidence</dt><dd>{record.repairNote}</dd><dt>Verification note</dt><dd>{draft.note}</dd></dl>
      <ErrorSummary error={error} />
      {error?.code === 'CONFLICT' && <Button type="button" onClick={reviewLatest}>I reviewed revision {record.revision}</Button>}
      <div className="actions"><Button variant="primary" onClick={finish} busy={desk.pending}>{desk.pending ? 'Saving…' : error?.code === 'SAVE' ? 'Retry save' : 'Confirm closure'}</Button><Button onClick={() => { setConfirm(false); setError(null); }} disabled={desk.pending}>Cancel</Button></div>
    </Modal>}
  </section>;
}

export function ReopenForm({ record, desk }) {
  const [open, setOpen] = useState(false);
  const [draft, update, stored] = useDraft(`reopen:${desk.actor.id}:${record.id}`, { reason: '' });
  const [error, setError] = useState(null);
  return <section><h2>Verified repair</h2><Alert success>Repair verified and closed.</Alert><p className="verification-copy">{record.verificationNote}</p><Button onClick={() => setOpen(true)}>Reopen request</Button>
    {open && <Modal title={`Reopen ${record.id}`} busy={desk.pending} onClose={() => setOpen(false)}><p>Returns to Assigned. Repair history is kept.</p><form noValidate onSubmit={async e => { e.preventDefault(); setError(null); try { await desk.save(record.id, record.revision, 'reopen', draft); setOpen(false); } catch (err) { setError(err); } }}><ErrorSummary error={error} /><Field label="Reason for reopening" required error={error?.fields?.reason}>{attrs => <textarea {...attrs} value={draft.reason} onChange={e => update({ reason: e.target.value })} maxLength={1200} rows={3} />}</Field><DraftWarning stored={stored} /><div className="actions"><Button variant="primary" type="submit" busy={desk.pending}>{desk.pending ? 'Saving…' : 'Confirm reopen'}</Button><Button onClick={() => setOpen(false)} disabled={desk.pending}>Cancel</Button></div></form></Modal>}
  </section>;
}

export function TechnicianForm({ record, desk }) {
  const [draft, update, stored] = useDraft(`repair:${desk.actor.id}:${record.id}`, { repairNote: record.repairNote, publicSummary: record.publicSummary, repairComplete: record.repairComplete, revision: record.revision });
  const revision = draft.revision;
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  async function save(type) { setError(null); setNotice(''); try { await desk.save(record.id, revision, type, draft); update({ revision: revision + 1 }); setNotice(type === 'ready' ? 'Sent for review.' : 'Repair notes saved.'); } catch (e) { setError(e); } }
  return <section className="technician-form"><h2>Update repair</h2><form noValidate onSubmit={e => { e.preventDefault(); save('ready'); }}><ErrorSummary error={error} />{notice && <Alert success>{notice}</Alert>}
    <Field label="Repair notes and repeat checks" required error={error?.fields?.repairNote}>{attrs => <textarea {...attrs} rows={4} maxLength={2000} value={draft.repairNote} onChange={e => update({ repairNote: e.target.value })} />}</Field>
    <Field label="Public summary" required error={error?.fields?.publicSummary} hint="Visible to the reporter. No private details.">{attrs => <textarea {...attrs} rows={3} maxLength={1200} value={draft.publicSummary} onChange={e => update({ publicSummary: e.target.value })} />}</Field>
    <div className="check-field"><label><CheckInput checked={draft.repairComplete} onChange={e => update({ repairComplete: e.target.checked })} aria-describedby={error?.fields?.repairComplete ? 'repair-complete-error' : undefined} aria-invalid={Boolean(error?.fields?.repairComplete)} />Repair checks complete</label>{error?.fields?.repairComplete && <p className="field-error" id="repair-complete-error">{error.fields.repairComplete}</p>}</div>
    <DraftWarning stored={stored} />{error?.code === 'CONFLICT' && <Button type="button" onClick={() => { update({ revision: record.revision }); setError(null); }}>I reviewed revision {record.revision}</Button>}
    <div className="actions"><Button variant="primary" type="submit" busy={desk.pending}>{desk.pending ? 'Saving…' : 'Send for review'}</Button><Button type="button" disabled={desk.pending} onClick={() => save('repair')}>Save repair notes</Button></div>
  </form></section>;
}

export function AssignmentForm({ record, desk }) {
  const [draft, update, stored] = useDraft(`assign:${desk.actor.id}:${record.id}`, { assigneeId: record.assigneeId, priority: record.priority, room: record.room });
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  return <details className="assignment"><summary><SlidersHorizontal aria-hidden="true" />Assignment & location<ChevronRight className="assignment-chevron" aria-hidden="true" /></summary><form noValidate onSubmit={async e => { e.preventDefault(); setError(null); setNotice(''); try { await desk.save(record.id, record.revision, 'assign', draft); setNotice('Assignment saved.'); } catch (err) { setError(err); } }}>
    <ErrorSummary error={error} />{notice && <Alert success>{notice}</Alert>}
    <div className="form-grid"><Field label="Technician" required error={error?.fields?.assigneeId}>{attrs => <select {...attrs} value={draft.assigneeId} onChange={e => update({ assigneeId: e.target.value })}><option value="">Choose technician</option>{profiles.Technician.map(p => <option value={p.id} key={p.id}>{p.name} · {p.id}</option>)}</select>}</Field><Field label="Priority" required error={error?.fields?.priority}>{attrs => <select {...attrs} value={draft.priority} onChange={e => update({ priority: e.target.value })}><option>Not set</option><option>High</option><option>Normal</option><option>Low</option></select>}</Field><Field label="Room" required error={error?.fields?.room}>{attrs => <input {...attrs} value={draft.room} onChange={e => update({ room: e.target.value })} maxLength={100} />}</Field></div><DraftWarning stored={stored} /><Button variant="primary" type="submit" busy={desk.pending}>{desk.pending ? 'Saving…' : 'Save assignment'}</Button>
  </form></details>;
}

export function NewRequestForm({ desk, onClose, onCreated }) {
  const empty = { title: '', building: '', room: '', description: '', intakeKey: '', assisted: false };
  const [draft, update, stored] = useDraft(`create:${desk.actor.id}`, empty);
  const [error, setError] = useState(null);
  const [help, setHelp] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [receipt, setReceipt] = useState('');
  function clearFiledDraft() {
    update(empty);
    writeDraft('create:'+desk.actor.id,empty);
    writeDraft('assistant:'+desk.actor.id,{});
  }
  if (receipt) return <Modal title="Repair request submitted" onClose={() => onCreated(receipt)}><p role="status">Facilities received your new request, <strong>{receipt}</strong>.</p><Button variant="primary" onClick={() => onCreated(receipt)}>View request</Button></Modal>;
  if (help) return <RepairAssistant desk={desk} draft={draft} updateDraft={update} close={onClose}
    onFiled={target => { clearFiledDraft(); if (target.kind==='ticket') onCreated(target.id); else onClose(); }}
    onManual={patch => { update({...patch,assisted:true}); setError(null); setHelp(false); }} />;
  function change(patch) {
    update(patch);
    if (error?.fields) {
      const fields = { ...error.fields };
      for (const key of Object.keys(patch)) delete fields[key];
      setError(Object.keys(fields).length ? { ...error, message: error.message, fields } : null);
    }
  }
  function review(e) {
    e.preventDefault();
    const messages = {
      title: 'Name the item that needs repair.',
      building: 'Choose a building to continue.',
      room: 'Enter a room number or a nearby landmark.',
      description: 'Describe what happens when you use the item.'
    };
    const fields = Object.fromEntries(Object.entries(messages).filter(([key]) => !draft[key].trim()));
    const first = Object.keys(fields)[0];
    if (first) {
      setError({ message: 'Check the highlighted fields before continuing.', fields });
      document.getElementById('report-' + first)?.focus();
      return;
    }
    setError(null);
    setReviewing(true);
  }
  async function submit() {
    setError(null);
    const {title,building,room,description}=draft;
    const intakeKey=draft.intakeKey || crypto.randomUUID();
    update({intakeKey});
    try {
      const id=await desk.save(null,null,'create',{title,building,room,description,intakeKey});
      clearFiledDraft();
      setReceipt(id);
    } catch (err) {
      setError(err);
      if (err.code === 'ALREADY_FILED' || Object.keys(err.fields ?? {}).length) setReviewing(false);
    }
  }
  if (reviewing) return <RequestReview draft={draft} busy={desk.pending} send={submit}
    edit={() => { setReviewing(false); setError(null); }} close={onClose} error={error} />;
  return <Modal className="report-form" title="Report a repair issue" onClose={onClose} busy={desk.pending}><form noValidate onSubmit={review}><p>All four fields are required. Use fictional details for this demo.</p><ErrorSummary error={error} />
    {error?.code==='ALREADY_FILED' && error.latest && <Button onClick={()=>{clearFiledDraft();onCreated(error.latest.id);}}>View saved request</Button>}
    <Field label="Equipment or issue" id="report-title" hint="Name the item that needs repair. Example: Wall shelf." required error={error?.fields?.title}>{attrs => <input {...attrs} value={draft.title} maxLength={160} onChange={e => change({ title: e.target.value })} />}</Field>
    <div className="form-grid"><Field label="Building" id="report-building" hint="Choose the building. Example: Library." required error={error?.fields?.building}>{attrs => <select {...attrs} value={draft.building} onChange={e => change({ building: e.target.value })}><option value="">Choose building</option>{buildings.map(b => <option key={b}>{b}</option>)}</select>}</Field><Field label="Room or location" id="report-room" hint="Give a room or landmark. Example: L-102, by the window." required error={error?.fields?.room}>{attrs => <input {...attrs} value={draft.room} maxLength={100} onChange={e => change({ room: e.target.value })} />}</Field></div>
    <Field label="Description" id="report-description" hint="Describe what happens. Example: The shelf moves when I put books on it." required error={error?.fields?.description}>{attrs => <textarea {...attrs} value={draft.description} maxLength={2000} rows={3} onChange={e => change({ description: e.target.value })} />}</Field><DraftWarning stored={stored} />
    <div className="intake-offer"><span>Need help writing this report or finding a similar repair?</span><Button onClick={() => setHelp(true)} disabled={desk.pending}>Help me report it</Button></div>
    <div className="actions">{!draft.building && !draft.room.trim() && <Button onClick={() => change({building:'Library', room:'L-102, by the window'})}>Use sample location</Button>}<Button variant="primary" type="submit" busy={desk.pending}>Review request</Button><Button disabled={desk.pending} onClick={onClose}>Cancel</Button></div>
  </form></Modal>;
}
