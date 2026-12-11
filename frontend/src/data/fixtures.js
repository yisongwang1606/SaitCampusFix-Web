export const profiles = {
  Dispatcher: [{ id: 'DISP-01', name: 'Dispatcher demo', initials: 'DD' }],
  Reporter: [
    { id: 'REP-001', name: 'Taylor Demo', initials: 'TD' },
    { id: 'REP-002', name: 'Casey Demo', initials: 'CD' },
    { id: 'REP-007', name: 'Alexandria-Mae Example-Synthetic Demonstration', initials: 'AD' },
  ],
  Technician: [
    { id: 'TECH-03', name: 'Morgan Demo', initials: 'MD' },
    { id: 'TECH-02', name: 'Jordan Demo', initials: 'JD' },
    { id: 'TECH-01', name: 'Riley Demo', initials: 'RD' },
  ],
};
export const statuses = ['Unassigned', 'Assigned', 'Ready for review', 'Closed'];
export const buildings = ['North Annex', 'Library', 'Student Centre'];
export const personName = (role, id) => profiles[role].find(p => p.id === id)?.name ?? 'Unassigned';

function request(id, title, building, room, priority, assigneeId, status, note, summary, complete, reporterId = 'REP-001') {
  return {
    id, title, building, room, priority, assigneeId, status, reporterId,
    description: id === 'FIX-0001' ? 'Door catches when closing. Hinge plate is loose.' : `Routine maintenance requested: ${title.toLowerCase()}.`,
    repairNote: note, publicSummary: summary, repairComplete: complete, revision: 1,
    history: [{ action: 'Request created', by: reporterId, at: '2026-10-07T15:00:00.000Z', public: true }],
  };
}

export function createFixtures() {
  return [
    request('FIX-0001', 'Loose hinge in classroom door', 'North Annex', 'B-214A', 'High', 'TECH-03', 'Ready for review', 'Replaced the hinge and verified ten open/close cycles.', 'Hinge replaced. Door opens and closes normally.', true),
    request('FIX-0002', 'Unstable wall shelf', 'Library', 'L-102', 'High', 'TECH-02', 'Ready for review', 'Secured both brackets. Shelf is stable after repeat checks.', 'Shelf brackets secured and checked.', true, 'REP-002'),
    request('FIX-0003', 'Flickering ceiling lamp', 'Student Centre', 'S-201', 'Normal', 'TECH-01', 'Ready for review', 'Replaced lamp. No flicker during the repeat check.', 'Lamp replaced and checked.', true),
    request('FIX-0004', 'Loose handrail bracket', 'North Annex', 'B-101', 'High', 'TECH-03', 'Ready for review', 'Bracket adjusted. Repeat check is pending.', 'Repair is being checked.', false, 'REP-002'),
    request('FIX-0005', 'Cabinet handle repair', 'Library', 'L-206', 'Low', 'TECH-02', 'Ready for review', 'Handle replaced and checked.', '', true),
    request('FIX-0006', 'Door closer adjustment', 'Student Centre', 'S-105', 'Normal', 'TECH-03', 'Assigned', '', 'Assigned to a technician.', false, 'REP-002'),
    request('FIX-0007', 'Leaking faucet', 'North Annex', 'B-112', 'Not set', '', 'Unassigned', '', 'Awaiting review and assignment.', false),
    { ...request('FIX-0041', 'Missing location for shelf repair', 'North Annex', '', 'Not set', 'TECH-03', 'Ready for review', 'Possible duplicate of FIX-0019. Repeat check pending.', '', false, 'REP-007'), revision: 8 },
  ];
}
