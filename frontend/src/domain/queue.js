const priorityRank = { High: 3, Normal: 2, Low: 1 };

export function compareRequests(a, b, sort) {
  if (sort === 'priority') {
    const difference = (priorityRank[b.priority] ?? 0) - (priorityRank[a.priority] ?? 0);
    if (difference) return difference;
  }
  return Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.id.localeCompare(b.id, undefined, { numeric: true });
}

export function repairIssue(row) {
  if (row.status !== 'Ready for review') return row.status;
  if (!row.room?.trim()) return 'Missing room';
  if (!row.repairComplete || !row.repairNote?.trim()) return 'Incomplete evidence';
  if (!row.publicSummary?.trim()) return 'Missing public update';
  return '';
}

export function buildingCounts(rows, buildings) {
  const totals = new Map(buildings.map(name => [name, 0]));
  for (const row of rows) {
    if (row.status !== 'Closed') totals.set(row.building, (totals.get(row.building) ?? 0) + 1);
  }
  return [...totals].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b));
}

