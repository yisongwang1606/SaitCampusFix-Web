import { useEffect, useState } from 'react';
import { Button } from './Primitives.jsx';
import { api } from '../services/api.js';

export function ClosureReceipts({ desk, latest, onReceipt }) {
  const [rows, setRows] = useState([]);
  const [now, setNow] = useState(() => Date.now());
  const [hidden, setHidden] = useState([]);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function refresh() {
      try {
        const receipts = await api.receipts(desk.actor,controller.signal);
        if (controller.signal.aborted) return;
        const time = Date.now();
        setRows(receipts.map(r => ({...r, until:time+r.remainingMs})));
        setNow(time); setError('');
        if (receipts.some(r => r.queued && !r.undone)) timer = setTimeout(refresh, receipts.some(r => r.remainingMs > 0) ? 1000 : 5000);
      } catch (ex) { if (!controller.signal.aborted) setError(ex.message); }
    }
    refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [desk.actor.id, desk.receiptVersion, latest, retry]);
  useEffect(() => {
    if (!rows.some(row => !row.undone && row.remainingMs > 0)) return;
    const timer = setInterval(() => setNow(Date.now()),200);
    return () => clearInterval(timer);
  }, [rows]);
  return <>{error && <div className="receipt" role="alert">{error} <Button onClick={() => setRetry(n => n+1)}>Reload receipts</Button></div>}
    {rows.filter(row => !hidden.includes(row.id)).map(row => {
      const seconds = Math.max(0,Math.ceil((row.until-now)/1000));
      return <div className="receipt" key={row.id}><div role="status"><strong>{row.undone ? 'Closure undone' : `${row.ids.length} closed`}</strong>
        <span> · {row.ids.join(', ')} · {row.undone ? 'Reporter emails cancelled.' : seconds ? 'Reporter emails on hold.' : `${row.sent} sent · ${row.queued} queued.`}</span></div>
        {!row.undone && seconds > 0 ? <Button busy={desk.pending} onClick={async () => {
          try { onReceipt(await desk.changeBatch(null,row.id)); }
          catch(ex) {setError(ex.message);}
        }}>Undo ({seconds}s)</Button> : <Button onClick={() => setHidden(ids => [...ids,row.id])}>Dismiss receipt</Button>}
      </div>;
    })}
  </>;
}

