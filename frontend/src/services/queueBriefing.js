import { compareRequests } from '../domain/queue.js';

const spokenLimit = 3;
const workOrder = { Unassigned: 0, Assigned: 1, 'Ready for review': 2 };

// Local briefing provider. Both the screen and the voice use this snapshot of dispatcher records.
export function buildQueueBriefing(records) {
  const open = records.filter(record => record.status !== 'Closed');
  const closed = records.length - open.length;
  const unassigned = open.filter(record => record.status === 'Unassigned').length;
  const assigned = open.filter(record => record.status === 'Assigned').length;
  const review = open.filter(record => record.status === 'Ready for review').length;
  const urgent = open.filter(record => record.priority === 'High').sort((a, b) =>
    workOrder[a.status] - workOrder[b.status] || compareRequests(a, b, 'newest')
  );
  const buildings = new Set(open.map(record => record.building)).size;
  const totals = records.length
    ? `The queue has ${records.length} ${records.length === 1 ? 'request' : 'requests'}. ${open.length} open, ${closed} closed.`
    : 'There are no requests in the queue.';
  const activity = open.length
    ? `Across ${buildings} ${buildings === 1 ? 'building' : 'buildings'}, ${unassigned} ${unassigned === 1 ? 'needs' : 'need'} a technician, ${assigned} ${assigned === 1 ? 'is' : 'are'} assigned and ${review} ${review === 1 ? 'is' : 'are'} ready for review.`
    : '';

  const locations = new Map();
  for (const record of urgent) locations.set(record.building, (locations.get(record.building) ?? 0) + 1);
  const [first, second] = [...locations].sort((a, b) => b[1] - a[1]);
  const concentration = first && first[1] > 1 && first[1] > (second?.[1] ?? 0)
    ? `${first[1]} of the ${urgent.length} urgent repairs are in ${first[0]}.`
    : '';
  const featured = urgent.slice(0, spokenLimit);
  const more = urgent.slice(spokenLimit);
  const urgentIntro = urgent.length
    ? `${urgent.length} urgent ${urgent.length === 1 ? 'repair' : 'repairs'}.`
    : 'No open repairs are marked high priority.';
  const speech = [totals, activity, urgentIntro, concentration].filter(Boolean);
  for (const record of featured) {
    speech.push(`${record.id}. ${record.title}. ${record.building}, ${record.room?.trim() || 'room not listed'}. ${record.status}.`);
  }
  if (more.length) speech.push(`${more.length} more urgent ${more.length === 1 ? 'repair is' : 'repairs are'} listed in the briefing.`);
  return { total: records.length, open: open.length, urgent: urgent.length, activity, concentration, featured, more, speech };
}
