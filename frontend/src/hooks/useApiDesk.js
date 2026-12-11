import { useEffect, useRef, useState } from 'react';
import { profiles } from '../data/fixtures.js';
import { DeskError } from '../domain/workflow.js';
import { clearDrafts } from '../services/storage.js';
import { api } from '../services/api.js';

export function useDesk() {
  const [records, setRecords] = useState([]);
  const [receiptVersion, setReceiptVersion] = useState(0);
  const [warning, setWarning] = useState('');
  const [actor, setActor] = useState(() => ['intake', 'help'].some(key => new URLSearchParams(window.location.search).get(key) === '1')
    ? { role:'Reporter', ...profiles.Reporter.find(p=>p.id==='REP-002') }
    : { role:'Dispatcher', ...profiles.Dispatcher[0] });
  const [failure, setFailure] = useState(false);
  const failNext = useRef(false);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    api.list(actor, controller.signal).then(rows => {
      if (controller.signal.aborted) return;
      setRecords(rows); setWarning(''); setConnected(true);
    }).catch(error => {
      if (controller.signal.aborted) return;
      setWarning(error.message); setConnected(false);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [actor.id, reloadCount]);

  function replace(record) { setRecords(old => old.some(r => r.id === record.id) ? old.map(r => r.id === record.id ? record : r) : [...old, record]); }
  async function mutation(work) {
    if (pendingRef.current) throw new DeskError('A save is already in progress.');
    if (!connected) throw new DeskError('Connection unavailable. Reload before saving.', {}, 'NETWORK');
    pendingRef.current = true; setPending(true);
    try { return await work(); }
    finally { pendingRef.current = false; setPending(false); }
  }
  async function save(id, revision, type, draft) {
    return mutation(async () => {
      const fail = failNext.current;
      if (fail) { failNext.current = false; setFailure(false); }
      try {
        const saved = type === 'create' ? await api.create(actor, draft, fail) : await api.action(actor, id, revision, type, draft, fail);
        replace(saved); setWarning(''); if (type === 'close') setReceiptVersion(n => n + 1); return saved.id;
      } catch (error) {
        if (error.latest) replace(error.latest);
        throw error;
      }
    });
  }
  function switchActor(role, id) {
    if (pendingRef.current) return;
    const person = profiles[role].find(p => p.id === id) ?? profiles[role][0];
    setRecords([]); setConnected(false); setLoading(true); setWarning('');
    setActor({ role, ...person });
  }
  async function changeBatch(command, undoId) {
    return mutation(async () => {
      let receipt;
      try {
        if (undoId) receipt = await api.undoBatch(actor, undoId);
        else {
          const fail = failNext.current;
          setSimulatedFailure(false);
          receipt = await api.closeBatch(actor, command, fail);
        }
      } finally {
        setReloadCount(n => n + 1);
      }
      return receipt;
    });
  }
  function setSimulatedFailure(value) { failNext.current = value; setFailure(value); }
  async function conflict(id) { return mutation(async () => { const row = await api.conflict(actor, id); replace(row); return row; }); }
  async function reset() {
    return mutation(async () => {
      const rows = await api.reset(actor);
      setRecords(rows); clearDrafts(); setSimulatedFailure(false); setEpoch(e => e + 1);
    });
  }
  return { actor, switchActor, visible: records, receiptVersion, changeBatch, warning, pending, save, failure, setSimulatedFailure, conflict, reset, epoch, loading, connected, reload: () => setReloadCount(c => c + 1) };
}
