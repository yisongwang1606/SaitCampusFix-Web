import { ArrowLeft, ChevronLeft, ChevronRight, CircleCheck, CircleDot, Clock3, TriangleAlert, FileText, MapPin, UserRound, Flag, ContactRound } from 'lucide-react';
import { personName } from '../data/fixtures.js';
import { ClosureForm, ReopenForm, TechnicianForm, AssignmentForm } from './WorkflowForms.jsx';
import { RepairObservations } from './RepairObservations.jsx';

export function RequestDetail({ record, desk, rows, onSelect, onBack, show }) {
  if (!record) return <section id="request-detail" tabIndex={-1} className={`detail empty-detail ${show ? '' : 'mobile-hidden'}`}><h1>No requests</h1><p>Try another search or filter.</p></section>;
  const index = rows.findIndex(r => r.id === record.id);
  const StatusIcon = record.status === 'Closed' ? CircleCheck : record.status === 'Ready for review' ? CircleCheck : record.status === 'Assigned' ? Clock3 : CircleDot;
  const dispatcher = desk.actor.role === 'Dispatcher';
  const technician = desk.actor.role === 'Technician';
  const description = record.description?.trim() ?? '';
  const normalized = value => value.toLowerCase().replace(/[.!]+$/, '');
  const hasDescription = description && normalized(description) !== normalized(record.title) && normalized(description) !== normalized(`Routine maintenance requested: ${record.title}`);
  return <section id="request-detail" tabIndex={-1} aria-label="Request details" className={`detail ${show ? '' : 'mobile-hidden'}`}>
    <div className="detail-overview">
    <header className="detail-hero">
    <div className="detail-toolbar"><div className="request-context"><button className="queue-back" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Repair queue</button><span className="request-id">{record.id}</span><span className="status-badge" data-status={record.status}><StatusIcon size={15} aria-hidden="true" /><strong>{record.status}</strong></span></div><div className="pager"><button className="icon-button" aria-label="Previous request" disabled={index <= 0 || desk.pending} onClick={() => onSelect(rows[index - 1].id)}><ChevronLeft aria-hidden="true" /></button><button className="icon-button" aria-label="Next request" disabled={index < 0 || index >= rows.length - 1 || desk.pending} onClick={() => onSelect(rows[index + 1].id)}><ChevronRight aria-hidden="true" /></button></div></div>
    <h1 data-priority={record.priority || 'Not set'}>{record.title}</h1>
    </header>
    <section className="description-panel" aria-labelledby="description-heading"><h2 id="description-heading">Description</h2><p className={hasDescription ? undefined : 'description-empty'}>{hasDescription ? description : 'no description'}</p></section>
    <dl className="metadata"><div><MapPin aria-hidden="true" /><dt>Location</dt><dd>{record.building}{record.room ? ` · ${record.room}` : ' · Room missing'}</dd></div>{desk.actor.role !== 'Reporter' && <div><UserRound aria-hidden="true" /><dt>Assignee</dt><dd>{personName('Technician', record.assigneeId)}{record.assigneeId ? ` · ${record.assigneeId}` : ''}</dd></div>}<div><Flag aria-hidden="true" /><dt>Priority</dt><dd><span className="priority-badge" data-priority={record.priority}><CircleDot size={15} aria-hidden="true" />{record.priority}</span></dd></div>{dispatcher && <div><ContactRound aria-hidden="true" /><dt>Reporter</dt><dd>{personName('Reporter', record.reporterId)} · {record.reporterId}</dd></div>}</dl>
    {desk.actor.role === 'Reporter' ? <section className="public-section"><h2>Public update</h2><p>{record.publicSummary || 'No update yet.'}</p></section> : <>
      <div className={`evidence-layout ${technician && record.status !== 'Closed' ? 'technician-layout' : ''}`}>
        <section className="evidence"><h2><FileText aria-hidden="true" />Repair evidence</h2><p className="evidence-copy">{record.repairNote || 'No repair evidence yet.'}</p><h3>Public update</h3><p className="summary-copy">{record.publicSummary || 'Public update missing.'}</p>{!record.repairComplete && <p className="evidence-warning"><TriangleAlert size={24} aria-hidden="true" /><span>Repair checks incomplete. Keep open.</span></p>}</section>
        {dispatcher && record.status === 'Ready for review' && <ClosureForm record={record} desk={desk} />}
        {dispatcher && record.status === 'Closed' && <ReopenForm record={record} desk={desk} />}
        {dispatcher && ['Unassigned', 'Assigned'].includes(record.status) && <section><h2>{record.status === 'Unassigned' ? 'Assign repair' : 'Repair in progress'}</h2><p>{record.status === 'Unassigned' ? 'Choose a technician below.' : 'Awaiting technician review.'}</p></section>}
        {technician && record.status !== 'Closed' && <TechnicianForm record={record} desk={desk} />}
        {technician && record.status === 'Closed' && <section><h2>Repair closed</h2><p>The dispatcher verified and closed this repair.</p></section>}
      </div>
    </>}
    {!technician && <RepairObservations key={desk.actor.id} actor={desk.actor} target={record.id} />}
    </div>
    {dispatcher && record.status !== 'Closed' && <AssignmentForm record={record} desk={desk} />}
  </section>;
}
