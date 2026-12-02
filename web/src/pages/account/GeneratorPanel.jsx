// "Write me a new task": the AI writes a fresh task for the chosen skill; the server checks it before we ever see it.
import { useEffect, useRef, useState } from 'react';
import { TYPE_LABEL, api, isNetworkError } from '../../lib.js';
import { useProgress, useStore } from '../../store.jsx';
import { mergeGenerated } from './sync.js';

const failure = (message, status) => Object.assign(new Error(message), { status }); // a status marks a real answer, not a lost connection

export default function GeneratorPanel() {
  const { health, refresh, toast } = useStore();
  const { role } = useProgress();
  const [skill, setSkill] = useState('');
  const [type, setType] = useState('');
  const [level, setLevel] = useState('2');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // { kind, text }
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  if (!health.ai) {
    return <div className="card"><h2>Fresh tasks written by AI</h2><p className="small dim">Switches on when this server has an AI key. Until then, practise the built-in tasks below.</p></div>;
  }
  const skillId = role.skills.some(s => s.id === skill) ? skill : (role.skills[0] || {}).id || '';
  const wait = text => setStatus({ kind: 'wait', text });

  const write = async () => {
    if (!navigator.onLine) { setStatus({ kind: 'warn', text: 'Writing a new task needs a connection.' }); return; }
    setBusy(true);
    wait('Your colleague is writing a task... this can take up to a minute.');
    try {
      // start a background job, then check on it every 2 seconds; a brief network hiccup while waiting does not lose the job
      const started = await api('POST', '/api/generate', { skillId, type: type || undefined, difficulty: Number(level) });
      const t0 = Date.now();
      let misses = 0;
      for (;;) {
        await new Promise(r => setTimeout(r, 2000));
        let job;
        try { job = await api('GET', '/api/generate/' + started.job); misses = 0; }
        catch (e) { if (!isNetworkError(e) || ++misses > 8) throw e; wait('Connection is slow, still trying...'); continue; }
        if (job.status === 'done') {
          mergeGenerated([job.task]);
          refresh();
          // do not pull the person away if they have already moved to another page
          if (mounted.current) location.hash = '#/task/' + job.task.id;
          else toast('Your new task is ready in Practice tasks.');
          return;
        }
        if (job.status === 'error') throw failure(job.error, 502);
        if (Date.now() - t0 > 180000) throw failure('This is taking too long. Please try again.', 504);
        wait('Your colleague is writing a task... ' + Math.round((Date.now() - t0) / 1000) + 's (usually under a minute).');
      }
    } catch (e) {
      setStatus({ kind: 'bad', text: isNetworkError(e) ? 'Could not reach the server. Check your connection and try again.' : e.message });
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <h2>Fresh tasks written by AI</h2>
      <p className="small dim">Pick a skill and get a brand-new task on it. An AI writes it and marks it; the answer key stays on the server, and code tasks are only offered after a reference solution passed every test. Evidence from these is labelled as AI-written.</p>
      <div className="row">
        <select aria-label="Skill to practise" value={skillId} onChange={e => setSkill(e.target.value)}>{role.skills.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select aria-label="Task type" value={type} onChange={e => setType(e.target.value)}>
          <option value="">Any type</option>
          {Object.entries(TYPE_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
        <select aria-label="Difficulty" value={level} onChange={e => setLevel(e.target.value)}><option value="1">Easy</option><option value="2">Medium</option><option value="3">Hard</option></select>
        <button type="button" onClick={write} disabled={busy || !skillId}>Write me a new task</button>
      </div>
      <div aria-live="polite">
        {status && (status.kind === 'wait' ? <p className="dim">{status.text}</p> : <div className={'notice ' + status.kind}>{status.text}</div>)}
      </div>
    </div>
  );
}
