import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Square, Volume2 } from 'lucide-react';
import { buildQueueBriefing } from '../services/queueBriefing.js';
import { Button } from './Primitives.jsx';

function ReadBriefing({ lines }) {
  const synth = window.speechSynthesis;
  const supported = Boolean(synth && window.SpeechSynthesisUtterance);
  const active = useRef(null);
  const [state, setState] = useState('idle');

  useEffect(() => {
    function cancel() {
      if (!active.current) return;
      active.current = null;
      synth.cancel();
    }
    function leavePage() {
      cancel();
      setState('idle');
    }
    window.addEventListener('pagehide', leavePage);
    return () => {
      window.removeEventListener('pagehide', leavePage);
      cancel();
    };
  }, [synth]);

  function stop() {
    active.current = null;
    synth.cancel();
    setState('idle');
  }

  function read() {
    const voices = synth.getVoices();
    const voice = voices.find(v => v.localService && /^en(-|$)/i.test(v.lang));
    setState('reading');
    function speakLine(i) {
      const utterance = new SpeechSynthesisUtterance(lines[i]);
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang ?? 'en-CA';
      active.current = utterance;
      utterance.onend = () => {
        if (active.current !== utterance) return;
        if (i + 1 < lines.length) speakLine(i + 1);
        else { active.current = null; setState('idle'); }
      };
      utterance.onerror = () => {
        if (active.current !== utterance) return;
        active.current = null;
        setState('error');
      };
      try { synth.speak(utterance); }
      catch { utterance.onerror(); }
    }
    speakLine(0);
  }

  if (!supported) return <span className="briefing-voice-note">Audio is unavailable in this browser.</span>;
  const reading = state === 'reading';
  const Icon = reading ? Square : Volume2;
  return <>
    <Button variant="primary" onClick={reading ? stop : read}>
      <Icon size={17} aria-hidden="true"/>{reading ? 'Stop reading' : 'Read aloud'}
    </Button>
    {state === 'error' && <span className="briefing-voice-note" role="status">Audio could not play. Try again or read the summary below.</span>}
  </>;
}

function UrgentList({ records, openRequest }) {
  return <ul className="briefing-items">{records.map(record =>
    <li key={record.id}>
      <button type="button" className="briefing-link" onClick={() => openRequest(record.id)}>
        <span>{record.id}</span> {record.title}
      </button>
      <p>{record.building} · {record.room?.trim() || 'Room not listed'} · {record.status}</p>
    </li>
  )}</ul>;
}

export function QueueBriefing({ records, openRequest, refresh, mobile }) {
  const brief = useMemo(() => buildQueueBriefing(records), [records]);
  const stats = [['Total', brief.total], ['Open', brief.open], ['Urgent', brief.urgent]];
  return <section className="queue-panel briefing" aria-labelledby="briefing-title">
    <div className="briefing-header"><div>
      <p className="panel-label">Entire queue · AI demo</p>
      <h2 id="briefing-title">Queue briefing</h2>
    </div>
    <Button onClick={refresh} aria-label="Refresh queue briefing" title="Refresh queue briefing"><RefreshCw size={17} aria-hidden="true"/></Button></div>
    <div className="briefing-audio">
      <ReadBriefing key={JSON.stringify([mobile, ...brief.speech])} lines={brief.speech}/>
    </div>
    <dl className="briefing-stats">{stats.map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
    )}</dl>
    <p className="briefing-activity">{brief.activity || (brief.total ? 'All requests are closed.' : 'There are no requests in the queue.')}</p>
    <h3>Urgent repairs</h3>
    {brief.urgent ? <>
      <p className="briefing-caption">Open repairs marked High. {brief.concentration}</p>
      <UrgentList records={brief.featured} openRequest={openRequest}/>
      {brief.more.length > 0 && <details className="briefing-more">
        <summary>{brief.more.length} more urgent {brief.more.length === 1 ? 'repair' : 'repairs'}</summary>
        <UrgentList records={brief.more} openRequest={openRequest}/>
      </details>}
    </> : <p className="briefing-caption">No open repairs are marked High.</p>}
  </section>;
}
