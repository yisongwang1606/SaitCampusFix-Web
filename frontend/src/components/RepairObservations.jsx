import { useEffect, useState } from 'react';
import { api, observationChanges } from '../services/api.js';
import { Alert, Button } from './Primitives.jsx';

export function RepairObservations({actor, target}) {
  const [notes,setNotes]=useState([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState('');
  const [version,setVersion]=useState(0);
  useEffect(()=>{
    const refresh=()=>setVersion(n=>n+1);
    observationChanges.addEventListener('change',refresh);
    return ()=>observationChanges.removeEventListener('change',refresh);
  },[]);
  useEffect(()=>{
    const ctl=new AbortController();
    setError('');
    api.observations(actor,ctl.signal).then(rows=>{
      if (!ctl.signal.aborted) setNotes(rows);
    }).catch(e=>{if(!ctl.signal.aborted)setError(e.message);});
    return ()=>ctl.abort();
  },[actor.id,version]);
  async function undo(id) {
    setBusy(id);
    try { await api.undoObservation(actor,id);setNotes(all=>all.filter(n=>n.id!==id)); }
    catch(e){setError(e.message);}
    finally{setBusy('');}
  }
  const visible=target?notes.filter(row=>row.target===target):notes;
  if (!visible.length&&!error)return null;
  return <section className="intake-notes"><h2>Repair observations</h2>
    {error&&<Alert>{error} <Button onClick={()=>setVersion(n=>n+1)}>Try again</Button></Alert>}
    <ul>{visible.map(note=><li key={note.id}><strong>{note.target} · {note.room}</strong><p>{note.note}</p>
      {actor.role==='Reporter'&&<Button disabled={!!busy} onClick={()=>undo(note.id)}>Undo observation</Button>}</li>)}</ul>
  </section>;
}
