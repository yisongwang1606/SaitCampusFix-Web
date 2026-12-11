import { profiles, buildings } from '../data/fixtures.js';

export class DeskError extends Error {
  constructor(message, fields = {}, code = 'VALIDATION') { super(message); this.fields = fields; this.code = code; }
}

export function canView(record, actor) {
  return actor.role === 'Dispatcher' || (actor.role === 'Reporter' && record.reporterId === actor.id) || (actor.role === 'Technician' && record.assigneeId === actor.id);
}

export function visibleRecords(records, actor) {
  return records.filter(r => canView(r, actor)).map(r => {
    const row = structuredClone(r);
    if (actor.role !== 'Dispatcher') {
      delete row.reporterId;
      row.history = row.history.map(({ action, at, public: isPublic }) => ({ action, at, public: isPublic }));
    }
    if (actor.role === 'Reporter') {
      delete row.repairNote; delete row.repairComplete; delete row.assigneeId;
      row.history = row.history.filter(h => h.public).map(({ action, at }) => ({ action, at }));
    }
    return row;
  });
}

export function closureProblems(record, draft) {
  const fields = {};
  if (!draft.evidence) fields.evidence = 'Confirm that you reviewed the repair evidence.';
  if (!draft.identity) fields.identity = 'Confirm the request ID and location.';
  if (!(draft.note ?? '').trim()) fields.note = 'Enter a verification note.';
  if ((draft.note ?? '').length > 1200) fields.note = 'Use no more than 1,200 characters.';
  if (!record.room.trim()) fields.location = 'The room is missing. Keep this request open and correct its location.';
  if (!record.repairComplete || !record.repairNote.trim()) fields.repair = 'Repair evidence is incomplete. The technician must finish the check.';
  if (!record.publicSummary.trim()) fields.summary = 'The public summary is missing. Ask the technician to complete it.';
  return fields;
}

export function applyAction(records, actor, id, revision, type, draft, at = new Date().toISOString()) {
  const record = records.find(r => r.id === id);
  if (!record || !canView(record, actor)) throw new DeskError('This request is not available in your current role.', {}, 'ACCESS');
  if (record.revision !== revision) throw new DeskError('This request changed after you started. Review the latest version before retrying. Your typed values are kept.', {}, 'CONFLICT');
  const next = structuredClone(record);
  let action;
  let isPublic = false;
  if (type === 'close') {
    if (actor.role !== 'Dispatcher' || record.status !== 'Ready for review') throw new DeskError('Only a dispatcher can close a request that is ready for review.');
    const fields = closureProblems(record, draft);
    if (Object.keys(fields).length) throw new DeskError('This request cannot be closed yet.', fields);
    next.status = 'Closed'; next.verificationNote = draft.note.trim();
    action = 'Repair verified and closed'; isPublic = true;
  } else if (type === 'reopen') {
    if (actor.role !== 'Dispatcher' || record.status !== 'Closed') throw new DeskError('Only a dispatcher can reopen a closed request.');
    if (!draft.reason?.trim()) throw new DeskError('Enter a reason for reopening.', { reason: 'A reason is required.' });
    if (draft.reason.length > 1200) throw new DeskError('Use a shorter reason.', { reason: 'Use no more than 1,200 characters.' });
    next.status = 'Assigned'; next.repairComplete = false;
    action = `Reopened: ${draft.reason.trim()}`;
    next.history.push({ action: 'Request reopened for further repair', by: actor.id, at, public: true });
  } else if (type === 'repair' || type === 'ready') {
    if (actor.role !== 'Technician' || !['Assigned', 'Ready for review'].includes(record.status)) throw new DeskError('Only the assigned technician can update an open repair.');
    const fields = {};
    if (!draft.repairNote?.trim()) fields.repairNote = 'Enter the repair work and checks performed.';
    if (type === 'ready' && !draft.publicSummary?.trim()) fields.publicSummary = 'Add a public summary before sending for review.';
    if (type === 'ready' && !draft.repairComplete) fields.repairComplete = 'Complete the repair and repeat check first.';
    if ((draft.repairNote?.length ?? 0) > 2000) fields.repairNote = 'Use no more than 2,000 characters.';
    if ((draft.publicSummary?.length ?? 0) > 1200) fields.publicSummary = 'Use no more than 1,200 characters.';
    if (Object.keys(fields).length) throw new DeskError('Check the repair fields.', fields);
    Object.assign(next, { repairNote: draft.repairNote.trim(), publicSummary: draft.publicSummary?.trim() ?? '', repairComplete: Boolean(draft.repairComplete) });
    if (type === 'ready') next.status = 'Ready for review';
    action = type === 'ready' ? 'Repair sent for dispatcher review' : 'Repair notes updated'; isPublic = type === 'ready';
  } else if (type === 'assign') {
    if (actor.role !== 'Dispatcher' || record.status === 'Closed') throw new DeskError('Only a dispatcher can assign an open request.');
    const fields = {};
    if (!profiles.Technician.some(p => p.id === draft.assigneeId)) fields.assigneeId = 'Choose a technician.';
    if (!['High', 'Normal', 'Low'].includes(draft.priority)) fields.priority = 'Choose a priority.';
    if (!draft.room?.trim()) fields.room = 'Enter the room.';
    if (Object.keys(fields).length) throw new DeskError('Complete the assignment fields.', fields);
    Object.assign(next, { assigneeId: draft.assigneeId, priority: draft.priority, room: draft.room.trim() });
    if (record.status === 'Unassigned' || record.assigneeId !== draft.assigneeId) { next.status = 'Assigned'; next.repairComplete = false; }
    action = 'Assignment, location and priority reviewed'; isPublic = true;
  } else throw new DeskError('Unknown action.');
  next.revision += 1;
  next.history.push({ action, by: actor.id, at, public: isPublic });
  return records.map(r => r.id === id ? next : r);
}

export function addRequest(records, actor, draft, at = new Date().toISOString()) {
  if (actor.role !== 'Reporter') throw new DeskError('Only a reporter can create a request.');
  const fields = {};
  if (!draft.title?.trim()) fields.title = 'Enter the equipment or repair issue.';
  if ((draft.title?.length ?? 0) > 160) fields.title = 'Use no more than 160 characters.';
  if (!buildings.includes(draft.building)) fields.building = 'Choose a building.';
  if (!draft.room?.trim()) fields.room = 'Enter a room or specific location.';
  if (!draft.description?.trim()) fields.description = 'Describe the issue.';
  if ((draft.description?.length ?? 0) > 2000) fields.description = 'Use no more than 2,000 characters.';
  if (Object.keys(fields).length) throw new DeskError('Check the required fields. Your typed values are kept.', fields);
  const number = Math.max(41, ...records.map(r => Number(r.id.split('-')[1]))) + 1;
  const record = { id: `FIX-${String(number).padStart(4, '0')}`, title: draft.title.trim(), building: draft.building, room: draft.room.trim(), description: draft.description.trim(), reporterId: actor.id, assigneeId: '', priority: 'Not set', status: 'Unassigned', repairNote: '', publicSummary: 'Awaiting review and assignment.', repairComplete: false, revision: 1, history: [{ action: 'Request created', by: actor.id, at, public: true }] };
  return [...records, record];
}
