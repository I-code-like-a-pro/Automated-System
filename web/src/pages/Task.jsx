import { useRef, useState } from 'react';
import { Sk, api, db, isNetworkError, runLocal, stars } from '../lib.js';
import { useProgress, useStore } from '../store.jsx';
import { Rubric, SkillChips } from '../components.jsx';

const wordCount = s => (s.trim().match(/\S+/g) || []).length;
const MODE_NOTE = { ai: 'Feedback written by AI against the rubric.', rubric: 'Automatic checklist review. It looks for key points and cannot judge writing like a person.', auto: 'Graded automatically against hidden tests / the answer key.' };

function Choices({ name, options, value, onPick }) {
  return options.map((option, i) => (
    <label className="opt" key={i}><input type="radio" name={name} checked={value === i} onChange={() => onPick(i)} /><span>{option}</span></label>
  ));
}

function CodeBox({ task, value, onChange }) {
  const [results, setResults] = useState(null);
  const [running, setRunning] = useState(false);
  const run = async () => { setRunning(true); setResults(await runLocal(value, task.code.fn, task.code.samples)); setRunning(false); };
  const onKeyDown = e => {
    if (e.key !== 'Tab' || e.shiftKey) return;
    e.preventDefault();
    const box = e.target;
    box.setRangeText('  ', box.selectionStart, box.selectionEnd, 'end');
    onChange(box.value);
  };
  return (
    <div>
      <textarea className="code" spellCheck={false} aria-label="Your code" value={value} onChange={e => onChange(e.target.value)} onKeyDown={onKeyDown} />
      <div className="row"><button className="alt" type="button" onClick={run} disabled={running}>{running ? 'Running...' : 'Run sample tests'}</button></div>
      {results && (
        <div aria-live="polite">
          {results.map((r, i) => {
            const sample = task.code.samples[i];
            return <div key={i} className={r.ok ? 'test-ok' : 'test-bad'}>{r.ok ? '✓ ' : '✗ '}{sample && task.code.fn + '(' + sample.args.map(a => JSON.stringify(a)).join(', ') + ') should be ' + JSON.stringify(sample.expect)}{!r.ok && ' (' + (r.err || 'got ' + JSON.stringify(r.got)) + ')'}</div>;
          })}
          <p className="small dim">{task.code.hiddenCount} more hidden tests run when you submit, including edge cases.</p>
        </div>
      )}
    </div>
  );
}

function initialAnswer(task, id) {
  if (task.type === 'mcq') return -1;
  if (task.type === 'scenario') return task.scenario.steps.map(() => -1);
  return db.drafts.get(id) || (task.type === 'code' ? task.code.starter : '');
}

function Workspace({ task, value, onChange }) {
  if (task.type === 'mcq') {
    return <div><pre className="codeblock">{task.mcq.code}</pre><fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="small dim">Choose the best answer</legend><Choices name="opt" options={task.mcq.options} value={value} onPick={onChange} /></fieldset></div>;
  }
  if (task.type === 'scenario') {
    return task.scenario.steps.map((step, i) => (
      <fieldset className="card" key={i}>
        <legend className="small dim">Step {i + 1} of {task.scenario.steps.length}</legend>
        <p><b>{step.prompt}</b></p>
        <Choices name={'step' + i} options={step.options} value={value[i]} onPick={k => onChange(value.map((v, n) => (n === i ? k : v)))} />
      </fieldset>
    ));
  }
  if (task.type === 'code') return <CodeBox task={task} value={value} onChange={onChange} />;
  const w = task.written;
  return (
    <div>
      {w.code && <pre className="codeblock">{w.code}</pre>}
      <p><b>{w.prompt}</b></p>
      <textarea aria-label="Your answer" value={value} onChange={e => onChange(e.target.value)} />
      <p className="small dim">{wordCount(value)} words (aim for {w.minWords}+)</p>
      <details><summary>How this will be assessed</summary><ul>{w.rubric.map(r => <li key={r.id}>{r.label}</li>)}</ul></details>
    </div>
  );
}

function toPayload(task, value) {
  if (task.type === 'mcq') return value < 0 ? null : { choice: value };
  if (task.type === 'scenario') return value.includes(-1) ? null : { choices: value };
  if (value.trim().length < 10) return null;
  return task.type === 'code' ? { code: value } : { text: value };
}

function TaskView({ task, id }) {
  const { toast, refresh } = useStore();
  const { best } = useProgress();
  const [value, setValue] = useState(() => initialAnswer(task, id));
  const [outcome, setOutcome] = useState(null);
  const [busy, setBusy] = useState(false);
  const startedAt = useRef(Date.now());
  const typed = task.type === 'code' || task.type === 'written';

  const change = next => { setValue(next); if (typed) db.drafts.set(id, next); };

  const submit = async () => {
    const answer = toPayload(task, value);
    if (!answer) { toast(typed ? 'Write your answer first.' : 'Choose an answer for every question.'); return; }
    const profile = db.profile.get();
    if (!profile) { toast('Create your profile first. It takes a minute and stays on this device.'); location.hash = '#/skills'; return; }
    const payload = { taskId: id, answer, studentName: profile.name, timeSpentSec: Math.round((Date.now() - startedAt.current) / 1000) };
    setBusy(true);
    try {
      if (!navigator.onLine) throw new TypeError('offline');
      const res = await api('POST', '/api/submit', payload);
      if (res.evidence) db.evidence.put(res.evidence);
      db.drafts.clear(id);
      setOutcome({ res });
      refresh();
    } catch (e) {
      if (isNetworkError(e)) { db.queue.push(payload); setOutcome({ queued: true }); }
      else setOutcome({ error: e.message });
    }
    setBusy(false);
  };

  const res = outcome && outcome.res;
  return (
    <>
      <p><a href="#/tasks">← All tasks</a></p>
      <h1>{task.title}</h1>
      <div className="meta"><span>Difficulty {stars(task.difficulty)}</span><span>about {task.minutes} min</span>{best[id] != null && <span className={'pill ' + Sk.levelName(best[id])}>Your best: {best[id]}%</span>}</div>
      <SkillChips skills={task.skills} />
      <div className="brief"><span className="from">From {task.from.name}, {task.from.title}</span>{task.brief}</div>
      {task.generated && <div className="notice info">This task was written by AI. Evidence earned here is labelled &quot;AI-written task&quot;.</div>}
      <div className="card">
        <Workspace task={task} value={value} onChange={change} />
        <div className="row"><button type="button" onClick={submit} disabled={busy}>{busy ? 'Grading...' : 'Submit for verified evidence'}</button><span className="small dim">Passing earns signed evidence.</span></div>
      </div>
      <div aria-live="polite">
        {outcome && outcome.queued && <div className="notice warn"><b>Saved on this device. </b>You are offline. Your answer will be graded the next time you are connected.</div>}
        {outcome && outcome.error && <div className="notice bad">{outcome.error}</div>}
        {res && (
          <section className="card">
            <div className="row" style={{ marginTop: 0 }}>
              <span className={'score ' + (res.passed ? 'pass' : 'fail')}>{res.score}%</span>
              <div><b>{res.passed ? 'Passed: ' + res.level : 'Not yet'}</b><div className="small dim">{MODE_NOTE[res.mode]}</div></div>
            </div>
            <p>{res.feedback}</p>
            <Rubric rubric={res.rubric} />
            {res.evidence && <div className="notice good"><b>Signed evidence issued and saved to your portfolio. </b><a href={'/verify/' + res.evidence.id}>View the verification page</a></div>}
            {res.note && <div className="notice info">{res.note}</div>}
            {!res.passed && <div className="notice info">You need 60% to earn evidence. Read the notes above, adjust and try again.</div>}
            <div className="row">
              <a className="btn" href="#/tasks">Next task</a>
              <a className="btn alt" href="#/skills">See my skill map</a>
              <button className="alt" type="button" onClick={() => { setOutcome(null); window.scrollTo(0, 0); }}>Try again</button>
            </div>
          </section>
        )}
      </div>
    </>
  );
}

export default function Task({ id }) {
  const { tasks } = useStore();
  const task = tasks.find(t => t.id === id);
  if (!task) return <div className="card"><h2>Task not found</h2><a href="#/tasks">Back to tasks</a></div>;
  return <TaskView task={task} id={id} />;
}
