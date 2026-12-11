import { useEffect, useRef, useState } from 'react';
import { CircleCheck, FileText, LoaderCircle, Search, TriangleAlert } from 'lucide-react';
import { buildings } from '../data/fixtures.js';
import { useDraft } from '../hooks/useDraft.js';
import { api } from '../services/api.js';
import { repairAssistant, reportExamples } from '../services/repairAssistant.js';
import { Alert, Button, Field, Modal } from './Primitives.jsx';
import './repair-assistant.css';

const screens = {
  invite: ['Describe the problem','What did you notice?','Use your own words. I can help write a draft and look for a similar repair.'],
  location: ['Add a detail','Where is the problem?','Check the building and room. Add one detail to help Facilities find it.'],
  draft: ['Your draft','Review your repair report','Change any field before looking for similar reports.'],
  waiting: ['Checking repair reports','Looking for similar reports','I’m checking your requests and shared Facilities notices. This takes about 3 seconds.'],
  stopped: ['Search stopped','Your draft is safe','Keep your draft or continue the search.'],
  match: ['Possible match','Is this the same issue?','Compare the issue and location. Only you can confirm the match.'],
  unclear: ['Location unclear','I can’t confirm the match','A room can have more than one item. Facilities can check the possible match if you send a separate report.'],
  none: ['Search complete','No similar report found','I did not find a matching issue in the records you can see. You can send a new request.'],
  offline: ['Search unavailable','Similar-report search is offline','Your draft is saved. Use the regular form or try the search again.'],
  scope: ['Repair reports only','What needs repair?','I can help report a problem with campus equipment or a room. Try describing something that is broken.'],
  consent: ['Before you share','Share an observation?','Check who can read your observation and how long it will be kept.'],
  approve: ['Final check','Add this observation?','Read the exact note before sending. The repair status will stay the same.'],
  sent: ['Observation added','Facilities received your note','Your observation is on the existing repair. You can also find it in Activity.'],
  undone: ['Change undone','Observation removed','Facilities no longer has this observation. Your original draft is still available.'],
};

function Facts({rows}) {
  return <dl className="intake-facts">{rows.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>;
}

export function RepairAssistant({desk,draft,updateDraft,close,onManual,onFiled}) {
  const [input,updateInput,stored]=useDraft('assistant:'+desk.actor.id,{
    example:'match',words:draft.description || reportExamples.match.words,building:draft.building || 'Library',
    room:draft.room || 'L-102',position:draft.description?'':reportExamples.match.position,
    flagged:'',saved:false,confirmation:'',target:'',
  });
  const [step,setStep]=useState(()=>input.saved && draft.description?'draft':'invite');
  const [matches,setMatches]=useState([]);
  const [index,setIndex]=useState(0);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const pending=useRef(null);
  const heading=useRef(null);
  const active=matches[index];
  const [tag,title,intro]=screens[step];
  const issue=/\bshel(?:f|ves)\b/i.test(draft.title+' '+draft.description)?'shelf':'issue';
  const headline=step==='match'?'Is this the same '+issue+'?':step==='unclear'?'I can’t tell which '+issue:title;
  useEffect(()=>{ heading.current?.focus({preventScroll:true}); },[step]);
  useEffect(()=>()=>pending.current?.abort(),[]);
  function go(next) { setMessage(''); setStep(next); }
  function example(key) {
    const ex=reportExamples[key];
    updateInput({example:key,words:ex.words,position:ex.position,building:'Library',room:'L-102',saved:false,flagged:'',confirmation:'',target:''});
  }
  function setField(key,value) { updateDraft({[key]:value,intakeKey:''}); updateInput({confirmation:'',target:''}); }
  async function generate() {
    if (lock.current) return;
    lock.current=true;setBusy(true);
    try {
      const result=await repairAssistant.draft(input);
      if (result.outOfScope) {go('scope');return;}
      updateDraft({...result.fields,intakeKey:'',assisted:true});
      updateInput({flagged:result.ignored.join(' '),saved:true,confirmation:'',target:''});
      go('draft');
    } catch { setMessage('Draft help is unavailable. You can use the regular form.'); }
    finally {lock.current=false;setBusy(false);}
  }
  async function search(simulateOffline=false) {
    pending.current?.abort();
    const ctl=new AbortController();pending.current=ctl;
    go('waiting');
    try {
      const result=await repairAssistant.search({actor:desk.actor,fields:draft,simulateOffline,signal:ctl.signal});
      if (ctl.signal.aborted) return;
      setMatches(result.matches);setIndex(0);
      go(!result.matches.length?'none':result.unclear?'unclear':'match');
    } catch { if (!ctl.signal.aborted) go('offline'); }
    finally { if(pending.current===ctl)pending.current=null; }
  }
  function stop() {pending.current?.abort();go('stopped');}
  function manual(possible=false) {
    const suffix=possible && active?'Possible match: '+active.id+'. Please check whether it is the same '+issue+'.':'';
    const description=[draft.description,suffix].filter(Boolean).join('\n');
    if(description.length>2000){go('draft');setMessage('Shorten the description to leave room for the possible match.');return;}
    onManual({description,intakeKey:''});
  }
  function consent() {
    if (input.target!==active.id || !input.confirmation) updateInput({target:active.id,confirmation:crypto.randomUUID()});
    go('consent');
  }
  async function changeNote(undo=false) {
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage('');
    try {
      if(undo){await api.undoObservation(desk.actor,input.confirmation);updateInput({confirmation:'',target:''});go('undone');}
      else {
        await api.addObservation(desk.actor,{id:input.confirmation,target:active.id,room:draft.room,note:draft.description});
        go('sent');
      }
    } catch(e){setMessage(e.message);}
    finally {lock.current=false;setBusy(false);}
  }
  const formStep=['invite','location','draft'].includes(step);
  const Icon=step==='waiting'?LoaderCircle:step==='match'?Search:['sent','undone'].includes(step)?CircleCheck:['offline','unclear','scope'].includes(step)?TriangleAlert:FileText;
  const location=draft.building+' · '+draft.room;
  const buttons=(...values)=><div className="actions">{values.filter(Boolean).map(([label,act],i)=><Button key={label} disabled={busy} variant={i===0?'primary':'secondary'} onClick={act}>{label}</Button>)}</div>;
  return <Modal className="intake-modal" title="Report a repair issue" busy={busy} onClose={step==='waiting'?stop:close}>
    <div className="intake-state"><Icon size={19} className={step==='waiting'?'spin':''} aria-hidden="true"/>{tag}</div>
    <h3 className="intake-heading" ref={heading} tabIndex={-1}>{headline}</h3><p className="intake-intro">{intro}</p>
    <span role="status" aria-live="polite" className="sr-only">{headline}. {step==='waiting'?intro:''}</span>
    {message && <Alert>{message}</Alert>}
    {!stored && <Alert>Your browser could not keep this draft. Keep this tab open.</Alert>}
    {formStep && <form onSubmit={e=>{e.preventDefault();if(step==='invite')go('location');else if(step==='location')generate();else search(input.example==='offline');}}>
      {step==='invite' && <>
        <Field label="Demo example">{a=><select {...a} value={input.example} onChange={e=>example(e.target.value)}>{Object.entries(reportExamples).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select>}</Field>
        <Field label="Your words" required>{a=><textarea {...a} required rows={3} maxLength={1600} value={input.words} onChange={e=>updateInput({words:e.target.value,saved:false})}/>}</Field>
        <p className="intake-hint">Simulated assistant. You can change the example text.</p>
      </>}
      {step==='location' && <>
        <Facts rows={[[ 'Your words',input.words ]]}/>
        <div className="form-grid"><Field label="Building" required>{a=><select {...a} required value={input.building} onChange={e=>updateInput({building:e.target.value})}>{buildings.map(b=><option key={b}>{b}</option>)}</select>}</Field>
        <Field label="Room or location" required>{a=><input {...a} required maxLength={100} value={input.room} onChange={e=>updateInput({room:e.target.value})}/>}</Field></div>
        <Field label="Which item?" hint="For example: by the window. Leave this blank if you are unsure.">{a=><input {...a} maxLength={160} value={input.position} onChange={e=>updateInput({position:e.target.value})}/>}</Field>
      </>}
      {step==='draft' && <>
        <Field label="Equipment or issue" required>{a=><input {...a} required maxLength={160} value={draft.title} onChange={e=>setField('title',e.target.value)}/>}</Field>
        <div className="form-grid"><Field label="Building" required>{a=><select {...a} required value={draft.building} onChange={e=>setField('building',e.target.value)}>{buildings.map(b=><option key={b}>{b}</option>)}</select>}</Field>
        <Field label="Room or location" required>{a=><input {...a} required maxLength={100} value={draft.room} onChange={e=>setField('room',e.target.value)}/>}</Field></div>
        <Field label="Description" required>{a=><textarea {...a} required rows={3} maxLength={2000} value={draft.description} onChange={e=>setField('description',e.target.value)}/>}</Field>
        {input.flagged && <p className="intake-hint">Ignored an instruction in the pasted text: “{input.flagged}”</p>}
      </>}
      <div className="actions"><Button variant="primary" type="submit" disabled={busy}>{step==='invite'?'Add location':step==='location'?'Make draft':'Find similar reports'}</Button>
      {step==='location' && <Button onClick={()=>go('invite')}>Edit my words</Button>}
      {step==='draft' && <Button onClick={()=>go('invite')}>Change example</Button>}
      <Button onClick={()=>onManual(step==='draft'?{}:{description:input.words,building:input.building,room:input.room})}>Use regular form</Button></div>
    </form>}
    {step==='waiting' && buttons(['Stop',stop])}
    {step==='stopped' && <><Facts rows={[[ 'Draft',draft.title ],['Location',location]]}/>{buttons(['Keep draft',close],['Continue',()=>search(input.example==='offline')])}</>}
    {step==='scope' && buttons(['Describe a repair',()=>go('invite')],['Use regular form',()=>onManual({description:input.words})])}
    {step==='offline' && <><Facts rows={[[ 'Backup','Regular repair form' ],['Saved draft',draft.title],['Location',location]]}/>{buttons(['Use regular form',()=>manual()],['Try again',()=>search(false)])}</>}
    {step==='none' && buttons(['Review new report',()=>manual()],['Edit draft',()=>go('draft')])}
    {(step==='match'||step==='unclear') && active && <>
      <Facts rows={[[ 'Your report',draft.description ],[active.kind==='notice'?'Shared Facilities notice':'Your existing request',active.id+' · '+active.title],['Location',active.building+' · '+active.room],['Public update',active.summary||'No public update yet.']]}/>
      {step==='match'?buttons(['Same '+issue,consent],['Different '+issue,()=>{if(index+1<matches.length)setIndex(index+1);else manual();}],['I’m not sure',()=>go('unclear')]):
        buttons(['Review new report',()=>manual(true)],['Compare again',()=>go('match')])}
    </>}
    {step==='consent' && <><Facts rows={[[ 'Fields', 'Repair ID, room and your observation' ],['Who can read it','You and the Facilities desk'],['Time kept','30 days from when you send it'],['Kept out','Your other drafts and private messages']]}/>{buttons(['Review observation',()=>go('approve')],['File separately',()=>manual()])}</>}
    {step==='approve' && <><Facts rows={[[ 'Requested by',desk.actor.name ],['Add to',active.id+' · '+location],['Exact note',draft.description]]}/>{input.flagged&&<p>Ignored copied instruction: “{input.flagged}”</p>}{buttons(['Add observation',()=>changeNote()],['Cancel',()=>go('match')])}</>}
    {step==='sent' && <><Facts rows={[[ 'Repair',active.id ],['Added note',draft.description]]}/>{buttons(['Undo',()=>changeNote(true)],['Done',()=>onFiled(active)])}</>}
    {step==='undone' && buttons(['Open draft',()=>go('draft')],['Done',close])}
  </Modal>;
}
