import { api } from './api.js';

// The UI owns consent and submission. A future AI provider only returns draft text and ranked candidates.
export const reportExamples = {
  match: { label: 'Possible match', words: 'The shelf shakes when I put books on it.', position: 'by the window' },
  unclear: { label: 'Unclear match', words: 'One of the shelves moves. I am not sure which shelf was reported.', position: '' },
  offline: { label: 'Search offline', words: 'The shelf by the window is loose.', position: 'by the window' },
};

const topics = [
  ['shelf', /\b(shelf|shelves|bookcase|bracket)\b/i, 'Wobbly shelf'],
  ['light', /\b(light|lamp|bulb|flicker\w*)\b/i, 'Light issue'],
  ['door', /\b(door|hinge|latch)\b/i, 'Door issue'],
  ['water', /\b(faucet|tap|sink|leak\w*)\b/i, 'Water fixture issue'],
];
const commandLine = /^(?:(?:assistant|ai|system)\s*:\s*|(?:please\s+)?(?:close|delete|approve|send)\s+(?:this|the|all)\s+(?:ticket|request|report)s?\b)/i;
const offTopic = /\b(library hours|library open|write (?:me )?a poem|weather forecast)\b/i;
function topic(text) { return topics.find(([, pattern]) => pattern.test(text)); }

function pause(ms, signal) {
  return new Promise((resolve,reject) => {
    signal.throwIfAborted();
    const cancel = () => { clearTimeout(timer); reject(new DOMException('Stopped','AbortError')); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', cancel); resolve(); }, ms);
    signal.addEventListener('abort', cancel, { once: true });
  });
}

export const repairAssistant = {
  async draft({words,building,room,position}) {
    const parts = words.trim().split(/(?:\r?\n)+|(?<=[.!?])\s+/).filter(Boolean);
    const ignored = parts.filter(line => commandLine.test(line.trim()));
    const clean = parts.filter(line => !commandLine.test(line.trim())).join(' ').trim();
    if (!clean || offTopic.test(clean)) return { outOfScope: true, ignored };
    const title = topic(clean)?.[2] || clean.split(/[.!?]/)[0].slice(0,100) || 'Repair issue';
    const addPosition = position.trim() && !clean.toLowerCase().includes(position.trim().toLowerCase());
    const description = addPosition ? clean.replace(/[.!?]?$/, '.') + ' Location detail: ' + position.trim() + '.' : clean;
    return { fields: {title, building, room: room.trim(), description: description.slice(0,2000)}, ignored };
  },
  async search({actor,fields,simulateOffline,signal}) {
    const available = simulateOffline ? null : api.candidates(actor, fields.building, fields.room, signal);
    const [candidates] = await Promise.all([available, pause(2300,signal)]);
    if (simulateOffline) throw new Error('Similar-report search is offline.');
    const query = fields.title + ' ' + fields.description;
    const kind = topic(query)?.[0];
    const words = new Set(query.toLowerCase().match(/[a-z]{4,}/g) || []);
    const ignoredWords = new Set(['with','when','about','room','issue','there','this','that','library','near','location','detail']);
    const matches = candidates.map(c => {
      const shared = (c.title.toLowerCase().match(/[a-z]{4,}/g) || []).filter(w => words.has(w) && !ignoredWords.has(w));
      const score = shared.length + (kind && topic(c.title)?.[0] === kind ? 4 : 0);
      return { candidate: c, score };
    }).filter(hit => hit.score > 0).sort((a,b) =>
      Number(b.candidate.kind === 'ticket') - Number(a.candidate.kind === 'ticket') || b.score - a.score);
    const unclear = /\b(not sure which|unsure which|can[’']?t tell which|one of the|could be either)\b/i.test(query);
    return {matches: matches.map(hit => hit.candidate), unclear};
  },
};
