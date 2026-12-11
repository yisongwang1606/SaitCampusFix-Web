import test from 'node:test';
import assert from 'node:assert/strict';
import { createFixtures } from '../data/fixtures.js';
import { applyAction, visibleRecords, addRequest } from './workflow.js';
const dispatcher = { role: 'Dispatcher', id: 'DISP-01' };
const verification = { evidence: true, identity: true, note: 'Independently checked this repair.' };

test('complete repairs close; incomplete repair or summary cannot close', () => {
  const rows = createFixtures();
  for (const id of ['FIX-0001', 'FIX-0002', 'FIX-0003']) assert.equal(applyAction(rows, dispatcher, id, 1, 'close', verification).find(r => r.id === id).status, 'Closed');
  for (const id of ['FIX-0004', 'FIX-0005', 'FIX-0041']) assert.throws(() => applyAction(rows, dispatcher, id, id === 'FIX-0041' ? 8 : 1, 'close', verification), /cannot be closed/);
  assert.equal(rows[0].status, 'Ready for review');
});
test('closure requires independent confirmations and a note', () => {
  for (const missing of ['evidence', 'identity', 'note']) assert.throws(() => applyAction(createFixtures(), dispatcher, 'FIX-0001', 1, 'close', { ...verification, [missing]: missing === 'note' ? '' : false }));
});
test('technician and reporter cannot close, and cannot access other records', () => {
  const rows = createFixtures();
  for (const actor of [{ role: 'Reporter', id: 'REP-001' }, { role: 'Technician', id: 'TECH-03' }]) assert.throws(() => applyAction(rows, actor, 'FIX-0001', 1, 'close', verification));
  assert.throws(() => applyAction(rows, { role: 'Technician', id: 'TECH-03' }, 'FIX-0002', 1, 'repair', {}), /not available/);
});
test('stale revisions are blocked before replacing any record', () => {
  const rows = createFixtures(); rows[0].revision = 2;
  assert.throws(() => applyAction(rows, dispatcher, 'FIX-0001', 1, 'close', verification), e => e.code === 'CONFLICT');
  assert.equal(rows[0].status, 'Ready for review');
});
test('reopen retains assignee and evidence while invalidating repair completion', () => {
  const closed = applyAction(createFixtures(), dispatcher, 'FIX-0001', 1, 'close', verification);
  assert.throws(() => applyAction(closed, dispatcher, 'FIX-0001', 2, 'reopen', { reason: '' }));
  const reopened = applyAction(closed, dispatcher, 'FIX-0001', 2, 'reopen', { reason: 'Door catches again.' })[0];
  assert.equal(reopened.status, 'Assigned'); assert.equal(reopened.assigneeId, 'TECH-03');
  assert.equal(reopened.repairComplete, false); assert.equal(reopened.repairNote, closed[0].repairNote);
  assert.ok(reopened.history.some(h => h.action === 'Repair verified and closed'));
});
test('role views remove identities and reporter-private evidence', () => {
  const tech = visibleRecords(createFixtures(), { role: 'Technician', id: 'TECH-03' });
  assert.equal(tech.length, 4); assert.ok(tech.every(r => r.assigneeId === 'TECH-03' && !('reporterId' in r) && r.history.every(h => !('by' in h))));
  const reporter = visibleRecords(createFixtures(), { role: 'Reporter', id: 'REP-001' });
  assert.equal(reporter.length, 4); assert.ok(reporter.every(r => !('repairNote' in r) && !('assigneeId' in r) && r.history.every(h => !('by' in h))));
});
test('technician must complete check and summary before sending for review', () => {
  const rows = createFixtures(); const actor = { role: 'Technician', id: 'TECH-03' };
  assert.throws(() => applyAction(rows, actor, 'FIX-0006', 1, 'ready', { repairNote: 'Adjusted closer', repairComplete: false, publicSummary: '' }));
  const next = applyAction(rows, actor, 'FIX-0006', 1, 'ready', { repairNote: 'Adjusted and checked closer', repairComplete: true, publicSummary: 'Closer adjusted and checked.' });
  assert.equal(next[5].status, 'Ready for review');
});
test('report creation validates missing room, then saves owned request', () => {
  const actor = { role: 'Reporter', id: 'REP-001' }; const draft = { title: 'Desk drawer', building: 'Library', description: 'Drawer sticks.', room: '' };
  assert.throws(() => addRequest(createFixtures(), actor, draft), e => Boolean(e.fields.room));
  const result = addRequest(createFixtures(), actor, { ...draft, room: 'L-110' });
  assert.equal(result.at(-1).id, 'FIX-0042'); assert.equal(result.at(-1).reporterId, actor.id);
});
