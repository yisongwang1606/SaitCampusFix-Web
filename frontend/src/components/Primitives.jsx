import { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Check, LoaderCircle, X, CircleHelp } from 'lucide-react';

export function CheckInput(props) {
  return <span className="check-control"><input {...props} type="checkbox" /><Check size={17} strokeWidth={2.2} aria-hidden="true" /></span>;
}

export function Button({ children, variant = 'secondary', busy = false, disabled = false, className = '', type = 'button', ...props }) {
  return <button className={`button ${variant} ${className}`} type={type} disabled={disabled || busy} {...props}>{busy && <LoaderCircle size={18} className="spin" aria-hidden="true" />}{children}</button>;
}

export function Field({ label, error, hint, children, required = false, id: givenId }) {
  const autoId = useId();
  const id = givenId ?? autoId;
  const control = children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined });
  return <div className="field"><label htmlFor={id}>{label}{required && <><span className="required" aria-hidden="true"> *</span><span className="sr-only"> (required)</span></>}</label>{hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}{control}{error && <p className="field-error" id={`${id}-error`}><AlertCircle size={16} aria-hidden="true" />{error}</p>}</div>;
}

export function Alert({ children, success = false }) {
  const Icon = success ? CheckCircle2 : AlertCircle;
  return <div className={`alert ${success ? 'success' : 'error'}`} role={success ? 'status' : 'alert'}><Icon size={20} aria-hidden="true" /><div>{children}</div></div>;
}

const reporterQuestions = [
  ['Where do I start?', 'As a Reporter, choose New request. Have the building, room and a short description ready.'],
  ['What if I can’t find a room number?', 'Choose the building and describe a nearby landmark, such as the first-floor library windows.'],
  ['What should I write in the description?', 'Describe what happens and when. For example, “The shelf moves when I put books on it.”'],
  ['What does High priority mean?', 'Facilities may need to act quickly because someone could get hurt or a space could be unusable.'],
  ['How can I check progress?', 'Search the repair queue for your request number and read the latest public update.']
];

export function HelpButton() {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="help-trigger" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <CircleHelp size={19} aria-hidden="true" /> Help
    </button>
    {open && <HelpDialog onClose={() => setOpen(false)} />}
  </>;
}

const staffQuestions = {
  Dispatcher: [
    ['Where do I start?', 'Open Repair queue and filter by building or status. Select a request to check its location and priority.'],
    ['How do I close a repair?', 'Choose a request marked Ready for review. Check the repair evidence and public update, complete both checks and enter a verification note. Choose Verify and close.'],
    ['Can I review several repairs together?', 'Open Close requests and select the repairs you want to review. Check the evidence for each one before confirming the batch.'],
    ['What if saving fails?', 'Read the error and check the current request status. If someone else changed the request, review the latest details before trying again.']
  ],
  Technician: [
    ['Where do I find my work?', 'Open Repair queue and select an assigned request. Check the building, room and description before starting.'],
    ['What should I record?', 'Describe the repair and how you checked it. Write a short public update that explains the result to the person who reported the issue.'],
    ['How do I hand off a repair?', 'Complete the required checks and choose Send for review. A dispatcher will review the evidence and close the request.'],
    ['How can I check progress?', 'Open Activity to see changes to your requests, or search the queue by request number.']
  ]
};

export function HelpDialog({ role, onClose }) {
  const questions = staffQuestions[role] ?? reporterQuestions;
  return <Modal title="Help centre" className="help-centre" showHelp={false} onClose={onClose}>
    <dl>{questions.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
    <Button variant="primary" onClick={onClose}>Back to previous screen</Button>
  </Modal>;
}

export function Modal({ title, showHelp = true, onEscape, onClose, busy = false, className = '', children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog.showModal();
    return () => { dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={ref} className={'modal '+className} aria-labelledby={titleId} onCancel={event => { event.stopPropagation(); event.preventDefault(); if (!busy) (onEscape ?? onClose)(); }}>
    <div className="modal-heading"><h2 id={titleId}>{title}</h2>{showHelp && <HelpButton />}<button className="icon-button" onClick={onClose} disabled={busy} aria-label="Close dialog"><X aria-hidden="true" /></button></div>
    {children}
  </dialog>;
}
