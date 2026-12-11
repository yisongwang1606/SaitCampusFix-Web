import test from 'node:test';
import assert from 'node:assert/strict';
import { buildingCounts, compareRequests, repairIssue } from './queue.js';

test('queue sorts by last update or by priority with newest first within each priority', () => {
  const rows = [
    { id: 'FIX-1', priority: 'High', updatedAt: '2026-10-01' },
    { id: 'FIX-2', priority: 'Not set', updatedAt: '2026-10-06' },
    { id: 'FIX-3', priority: 'Low', updatedAt: '2026-10-05' },
    { id: 'FIX-4', priority: 'Normal', updatedAt: '2026-10-04' },
    { id: 'FIX-5', priority: 'High', updatedAt: '2026-10-03' },
  ];
  const order = sort => [...rows].sort((a, b) => compareRequests(a, b, sort)).map(row => row.id);
  assert.deepEqual(order('newest'), ['FIX-2', 'FIX-3', 'FIX-4', 'FIX-5', 'FIX-1']);
  assert.deepEqual(order('priority'), ['FIX-5', 'FIX-1', 'FIX-4', 'FIX-3', 'FIX-2']);
});

test('chart and table keep zero counts and omit closed repairs', () => {
  const rows = [
    { building:'North', status:'Assigned' }, { building:'North', status:'Ready for review' },
    { building:'South', status:'Closed' }, { building:'Library', status:'Unassigned' }
  ];
  assert.deepEqual(buildingCounts(rows,['North','South','Library']), [['North',2],['Library',1],['South',0]]);
  assert.deepEqual(buildingCounts([],['South']), [['South',0]]);
});

test('select ready requires every review condition even for a ready repair', () => {
  const ready = {status:'Ready for review',room:'A-12',repairComplete:true,repairNote:'Tested',publicSummary:'Fixed'};
  assert.equal(repairIssue(ready),'');
  for (const missing of [{status:'Assigned'},{status:'Closed'},{room:' '},{repairComplete:false},{repairNote:''},{publicSummary:' '}])
    assert.ok(repairIssue({...ready,...missing}));
});

