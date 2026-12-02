// What appears inside the workday: feed entries, the work-upload card and the two pop-up questions.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Chip, Icon } from './parts.jsx';
import { errText, fmtMin, toMin, useAlive } from './util.js';

const SPARK = 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z';
const FILE = ['M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z', 'M14 3v5h5'];
const UPLOAD = 'M12 16V4m0 0L7 9m5-5l5 5M5 20h14';

const intoView = el => el && el.scrollIntoView({ behavior: 'smooth', block: 'end' });

// Every new entry in the feed scrolls itself into view.
export function Entry({ className, children }) {
  const ref = useRef(null);
  useEffect(() => { intoView(ref.current); }, []);
  return <div className={className || ''} ref={ref}>{children}</div>;
}

export function Message({ person: p, text, time }) {
  return (
    <Entry className="msg">
      <div className="av" style={{ background: p.color }} aria-hidden="true">{p.ini}</div>
      <div className="mb"><div className="mh"><b>{p.name}</b><span className="r">{p.role}</span><time>{time}</time></div><div className="txt">{text}</div></div>
    </Entry>
  );
}

export const MyMessage = ({ text, time }) => (
  <Entry className="msg me"><div className="mb"><div className="mh"><b>You</b><time>{time}</time></div><div className="txt">{text}</div></div></Entry>
);

export const Typing = ({ person: p }) => (
  <Entry className="msg">
    <div className="av" style={{ background: p.color }}>{p.ini}</div>
    <div className="typing" aria-label={p.name + ' is typing'}><i /><i /><i /></div>
  </Entry>
);

/* ---------------------------------------------------------------- the work-upload card: paste text or attach a file, get a review, revise once */
function Review({ result: r }) {
  const ok = !r.needsRevision, good = r.score >= 80;
  return (
    <div className={'fb ' + (good ? 'ok' : 'warn')}>
      <h4><Icon paths={[SPARK]} size={18} />{' ' + (good ? 'Well done' : ok ? 'Reviewed' : 'Fix this') + ' · ' + r.score + '%'}</h4>
      <p>{r.feedback}</p>
      {r.fixes && r.fixes.length > 0 && <ul>{r.fixes.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      <div className="chips">{r.rubric.map((x, i) => <Chip key={i} cls={x.score >= 0.7 ? 'ok' : 'warn'}>{x.label + ' ' + Math.round(x.score * 100) + '%'}</Chip>)}</div>
      {r.mode === 'rubric' && <p className="xs muted" style={{ marginTop: '8px' }}>Checklist review (the AI reviewer was not available): it looks for key points and cannot judge quality like a person.</p>}
    </div>
  );
}

function FileTag({ name, onRemove }) {
  return <div className="file"><Icon paths={FILE} size={18} /><span>{name}</span>{onRemove && <button type="button" className="link" onClick={onRemove}>Remove</button>}</div>;
}

export function TaskCard({ step: st, result: saved, manager, post, onDone }) {
  const alive = useAlive();
  const card = useRef(null);
  const fileIn = useRef(null);
  const [review, setReview] = useState(saved || null);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState('');
  const [attached, setAttached] = useState(null);
  const [fileError, setFileError] = useState('');
  const [failure, setFailure] = useState('');

  // an accepted review lets the day carry on; one that needs revision keeps the editor open under the feedback
  useEffect(() => {
    intoView(card.current);
    if (review && !review.needsRevision) onDone();
  }, [review]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickFile = () => {
    const input = fileIn.current, f = input.files[0];
    input.value = '';
    if (!f) return;
    if (/\.(txt|md)$/i.test(f.name)) { f.text().then(t => { if (alive()) setText(v => (v ? v + '\n\n' : '') + t.slice(0, 7000)); }); return; }
    const mime = /\.pdf$/i.test(f.name) ? 'application/pdf' : /\.png$/i.test(f.name) ? 'image/png' : /\.jpe?g$/i.test(f.name) ? 'image/jpeg' : null;
    if (!mime) { setFileError('Word files cannot be read. Paste the text, or save it as a PDF.'); return; }
    if (f.size > 1.5 * 1024 * 1024) { setFileError('That file is over 1.5 MB. Use a smaller screenshot or paste the text.'); return; }
    const reader = new FileReader();
    reader.onload = () => { if (alive()) { setAttached({ name: f.name, mime, data: String(reader.result).split(',')[1] }); setFileError(''); } };
    reader.readAsDataURL(f);
  };

  const submit = async () => {
    if (text.trim().length < 20 && !attached) { setFileError('Write or paste your work first (at least a few sentences), or attach a file.'); return; }
    setSending(true); setFailure(''); setFileError(''); setReview(null);
    try {
      const r = await post({ text, files: attached ? [{ mime: attached.mime, data: attached.data }] : [] });
      if (!alive()) return;
      setAttached(null); setSending(false); setReview(r);
    } catch (e) { if (alive()) { setSending(false); setFailure(errText(e)); } }
  };

  const editing = !sending && (!review || review.needsRevision);
  return (
    <div className="task" ref={card}>
      <Chip cls="blue">{'New task · due ' + st.due}</Chip>
      <h3>{st.title}</h3>
      <p>{st.brief}</p>
      <div className="tbody">
        {sending && (
          <>
            {attached && <FileTag name={attached.name} />}
            <div className="review"><div className="spin" />{manager.name + ' is reading your work...'}</div>
          </>
        )}
        {!sending && failure && <div className="notice bad" style={{ marginBottom: '8px' }}>{failure}</div>}
        {!sending && review && <Review result={review} />}
        {editing && (
          <>
            {review && <p className="small" style={{ marginTop: '10px' }}>Revise your work using the notes above, then resubmit.</p>}
            <textarea aria-label="Your work" placeholder="Paste your work here, or attach a PNG, JPG or PDF below" value={text} onChange={e => setText(e.target.value)} />
            <div className="upl">
              <button className="btn out sm" type="button" onClick={() => fileIn.current.click()}><Icon paths={[UPLOAD]} size={18} />Attach a file</button>
              <button className="btn pri sm" type="button" onClick={submit}>Submit for review</button>
            </div>
            <input type="file" accept=".png,.jpg,.jpeg,.pdf,.txt,.md" hidden aria-label="Attach a file" ref={fileIn} onChange={pickFile} />
            <div>{attached && <FileTag name={attached.name} onRemove={() => setAttached(null)} />}</div>
            <div aria-live="polite">{fileError && <div className="notice bad">{fileError}</div>}</div>
            <p className="xs muted" style={{ marginTop: '8px' }}>Paste text, or attach a PNG, JPG or PDF (under 1.5 MB). Word files: paste the text.</p>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- pop-up questions */
function Modal({ children }) {
  const ref = useRef(null);
  useEffect(() => { const first = ref.current.querySelector('button, input'); if (first) first.focus(); }, []);
  return createPortal(
    <div className="scrim sim" id="modal" ref={ref}><div className="sheet" role="dialog" aria-modal="true">{children}</div></div>,
    document.body,
  );
}

const ModalHead = ({ cls, label, time }) => (
  <div className="hd" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}><Chip cls={cls}>{label}</Chip><span className="small muted">{fmtMin(toMin(time))}</span></div>
);

export function DecisionModal({ step: st, onPick }) {
  const [why, setWhy] = useState('');
  return (
    <Modal>
      <ModalHead cls="warn" label="Decision needed" time={st.t} />
      <h2 style={{ fontSize: '21px', marginBottom: '6px' }}>{st.q}</h2>
      <p className="muted small">You cannot do both. Choose what you start with.</p>
      <div className="choices">
        {['a', 'b'].map(k => <button className="choice" type="button" key={k} onClick={() => onPick({ k, why })}><b>{st[k].title}</b><span className="small muted">{st[k].detail}</span></button>)}
      </div>
      <div className="field"><label>Why? (optional)</label><input placeholder="One line explaining your choice" aria-label="Why? (optional)" value={why} onChange={e => setWhy(e.target.value)} /></div>
    </Modal>
  );
}

export function QuizModal({ step: st, post, onContinue }) {
  const alive = useAlive();
  const [picked, setPicked] = useState(null);
  const [result, setResult] = useState(null);
  const answer = async k => {
    setPicked(k);
    try { const r = await post({ choice: k }); if (alive()) setResult(r); }
    catch { if (alive()) setPicked(null); } // post() has already shown the error
  };
  const mark = k => (!result ? '' : k === result.answer ? ' right' : k === picked ? ' wrong' : '');
  return (
    <Modal>
      <ModalHead cls="blue" label="Afternoon check-in" time={st.t} />
      <h2 style={{ fontSize: '21px' }}>{st.q}</h2>
      <div className="choices">
        {st.options.map((o, k) => <button className={'choice' + mark(k)} type="button" key={k} disabled={picked !== null} onClick={() => answer(k)}><b>{o}</b></button>)}
      </div>
      <div>
        {result && (
          <>
            <p className="why"><b>{result.correct ? 'Correct. ' : 'Not quite. '}</b>{result.why}</p>
            <button className="btn pri block" type="button" style={{ marginTop: '14px' }} onClick={onContinue}>Continue</button>
          </>
        )}
      </div>
    </Modal>
  );
}
