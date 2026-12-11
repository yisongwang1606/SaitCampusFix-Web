import { DeskError } from '../domain/workflow.js';

async function request(path, actor, { method = 'GET', body, fail = false, signal } = {}) {
  const headers = { 'X-Demo-Actor': actor.id };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (fail) headers['X-Demo-Fail-Save'] = 'true';
  let response;
  try {
    response = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000) });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new DeskError('Connection lost. Draft kept. Reload to check whether your save completed before retrying.', {}, 'NETWORK');
  }
  let payload;
  try { payload = await response.json(); }
  catch { throw new DeskError('Service unavailable. Draft kept. Try loading again.', {}, 'NETWORK'); }
  if (!response.ok) {
    const error = new DeskError(payload.message || 'The server could not complete this request.', payload.fields || {}, payload.code || 'SAVE');
    error.latest = payload.latest;
    throw error;
  }
  return payload;
}

export const observationChanges = new EventTarget();
async function saveObservation(path, actor, options) {
  const result = await request(path, actor, options);
  observationChanges.dispatchEvent(new Event('change'));
  return result;
}

export const api = {
  list: (actor, signal) => request('/requests', actor, { signal }),
  candidates: (actor, building, room, signal) => request('/intake/candidates?' + new URLSearchParams({ building, room }), actor, { signal }),
  observations: (actor, signal) => request('/intake/observations', actor, { signal }),
  addObservation: (actor, body) => saveObservation('/intake/observations', actor, { method: 'POST', body }),
  undoObservation: (actor, id) => saveObservation('/intake/observations/' + encodeURIComponent(id), actor, { method: 'DELETE' }),
  create: (actor, draft, fail) => request('/requests', actor, { method: 'POST', body: draft, fail }),
  action: (actor, id, revision, type, draft, fail) => request(`/requests/${encodeURIComponent(id)}/actions`, actor, { method: 'POST', body: { type, revision, draft }, fail }),
  receipts: (actor, signal) => request('/closures', actor, { signal }),
  closeBatch: (actor, body, fail) => request('/closures', actor, { method: 'POST', body, fail }),
  undoBatch: (actor, id) => request(`/closures/${id}/undo`, actor, { method: 'POST' }),
  conflict: (actor, id) => request(`/demo/requests/${encodeURIComponent(id)}/revision`, actor, { method: 'POST' }),
  reset: actor => request('/demo/reset', actor, { method: 'POST' }),
};
