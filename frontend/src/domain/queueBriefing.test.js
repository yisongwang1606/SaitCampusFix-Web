import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQueueBriefing } from '../services/queueBriefing.js';

function request(id, changes = {}) {
  return { id, title: 'Loose hinge', building: 'Library', room: 'L-102',
    priority: 'High', status: 'Assigned', updatedAt: '2026-11-01', ...changes };
}

test('totals cover the whole queue and only open High repairs are urgent', () => {
  const brief = buildQueueBriefing([
    request('FIX-1', { status: 'Closed' }), request('FIX-2', { priority: 'Low' }),
    request('FIX-3', { status: 'Ready for review' }), request('FIX-4', { status: 'Unassigned', room: '' }),
  ]);
  assert.deepEqual([brief.total, brief.open, brief.urgent], [4, 3, 2]);
  assert.match(brief.activity, /1 needs a technician, 1 is assigned and 1 is ready for review/);
  assert.deepEqual(brief.featured.map(r => r.id), ['FIX-4', 'FIX-3']);
  assert.match(brief.speech.join(' '), /room not listed/);
  assert.doesNotMatch(brief.speech.join(' '), /FIX-[12]/);
});

test('narration prioritizes unassigned and active work, then the latest update, and caps spoken details', () => {
  const rows = [
    request('FIX-1', { status: 'Ready for review' }), request('FIX-2'),
    request('FIX-3', { updatedAt: '2026-11-23' }),
    request('FIX-4', { status: 'Unassigned' }),
  ];
  const brief = buildQueueBriefing(rows);
  assert.deepEqual(brief.featured.map(r => r.id), ['FIX-4', 'FIX-3', 'FIX-2']);
  assert.deepEqual(brief.more.map(r => r.id), ['FIX-1']);
  assert.match(brief.concentration, /Library/);
  assert.doesNotMatch(brief.speech.join(' '), /FIX-1/);
  assert.match(brief.speech.at(-1), /1 more urgent repair/);
  assert.equal(rows[0].id, 'FIX-1');
});

test('empty queues, closed repairs and tied locations do not produce spurious urgent findings', () => {
  const empty = buildQueueBriefing([]);
  assert.deepEqual([empty.total, empty.open, empty.urgent], [0, 0, 0]);
  assert.match(empty.speech[0], /no requests/);
  const closed = buildQueueBriefing([request('FIX-1', { status: 'Closed' })]);
  assert.equal(closed.urgent, 0);
  assert.equal(closed.activity, '');
  const tied = buildQueueBriefing([request('FIX-1'), request('FIX-2', { building: 'North Annex' })]);
  assert.equal(tied.concentration, '');
});
