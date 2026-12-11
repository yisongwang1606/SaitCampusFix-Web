export const DRAFT_KEY = 'sait-campus-fix:drafts:v1';

export function readDraft(key, initial) {
  try {
    const candidate = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}')[key];
    if (!candidate || typeof candidate !== 'object') return initial;
    // Only restore fields of the expected type; never merge arbitrary persisted keys.
    return Object.fromEntries(Object.entries(initial).map(([field, value]) => [field, typeof candidate[field] === typeof value ? candidate[field] : value]));
  } catch { return initial; }
}
export function writeDraft(key, draft) {
  try {
    const all = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...all, [key]: draft }));
    return true;
  } catch { return false; }
}
export function clearDrafts() { try { localStorage.removeItem(DRAFT_KEY); } catch { /* Record saving reports the storage error separately. */ } }
