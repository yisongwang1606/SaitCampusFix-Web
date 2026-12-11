import { useRef, useState } from 'react';
import { Alert, Button, Modal } from './Primitives.jsx';

const steps = [
  ['Find the location', 'Check the building and room number, such as Library, L-102.'],
  ['Identify the item', 'Name the item and a nearby landmark, such as the shelf by the window.'],
  ['Describe the problem', 'Write what you noticed. For example, the shelf moves when you add books.']
];

export function Welcome({ onStart, onSkip }) {
  return <main className="welcome-wrap" id="main-content" tabIndex={-1}>
    <section className="report-welcome">
      <span className="help-label">Getting started</span>
      <h1>Report a campus repair</h1>
      <p>Tell Facilities what needs fixing and where to find it.</p>
      <ol>{steps.map(([title, detail]) => <li key={title}><strong>{title}</strong><p>{detail}</p></li>)}</ol>
      <div className="actions"><Button variant="primary" onClick={onStart}>New request</Button>
        <Button onClick={onSkip}>View repair queue</Button></div>
    </section>
  </main>;
}

export function RequestReview({ draft, busy, send, edit, close, error }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  function dismiss() {
    setOpen(false);
    toggle.current?.focus();
  }
  return <Modal className="request-review" title="Review your request" busy={busy}
    onClose={close} onEscape={open ? dismiss : edit}>
    <p>Check the details before sending them to Facilities.</p>
    {error && <Alert>{error.message}</Alert>}
    <div className="review-columns">
      <dl>{[['Equipment or issue', draft.title], ['Location', draft.building + ', ' + draft.room], ['Description', draft.description]].map(([name, value]) =>
        <div key={name}><dt className="help-label">{name}</dt><dd>{value}</dd></div>)}</dl>
      <section className="priority-info">
        <span className="help-label">Priority</span><h3>Awaiting assessment</h3>
        <button ref={toggle} type="button" className="button primary" aria-expanded={open}
          aria-controls="priority-definition" onClick={() => setOpen(!open)}>
          {open ? 'Close explanation' : 'What does priority mean?'}
        </button>
        <p id="priority-definition" hidden={!open}>Priority tells Facilities how urgent a repair is. High means someone could get hurt or lose access to a space. A loose shelf that could fall is one example.</p>
        {!open && <p>Facilities sets the priority after reviewing your report.</p>}
      </section>
    </div>
    <div className="actions"><Button disabled={busy} onClick={edit}>Edit details</Button>
      <Button variant="primary" busy={busy} onClick={send}>{busy ? 'Sending…' : 'Send request'}</Button></div>
  </Modal>;
}
