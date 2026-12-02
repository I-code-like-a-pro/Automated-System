import { useEffect, useRef, useState } from 'react';
import { Sk, api, db, isNetworkError, plural } from '../lib.js';
import { useProgress, useStore } from '../store.jsx';
import { SkillMap, TaskCard } from '../components.jsx';
import { RestoreCard } from './account/index.jsx';

const DEMO_COURSEWORK = 'Data Structures and Algorithms\nSoftware Engineering group project\nGit and GitHub workshop\nUniversity hackathon team\nWeb Security elective';

function useDemo() {
  const { refresh, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const start = async () => {
    if (db.profile.get() && db.evidence.list().length && !db.cache.get('demo') && !window.confirm('The demo replaces the profile and evidence stored in this browser. Download a backup first if you want to keep it. Continue?')) return;
    setBusy(true);
    try {
      const res = await api('POST', '/api/demo');
      db.profile.set({ name: res.studentName, major: 'Computer Science', year: '2026', role: 'software-engineer', coursework: DEMO_COURSEWORK });
      db.evidence.replaceAll(res.evidence);
      db.cache.set('demo', { cohort: res.cohort, at: new Date().toISOString() });
      toast('Demo loaded: a student with real, signed evidence');
      location.hash = '#/skills';
      refresh();
    } catch (e) { toast(isNetworkError(e) ? 'The demo needs a connection to the server.' : e.message); }
    setBusy(false);
  };
  return { start, busy };
}

function Onboard({ demo }) {
  const { roles } = useStore();
  const { refresh, toast } = useStore();
  const { role } = useProgress();
  const [form, setForm] = useState({ name: '', major: '', year: '', role: 'software-engineer', coursework: '' });
  const field = name => ({ id: 'f-' + name, value: form[name], onChange: e => setForm(f => ({ ...f, [name]: e.target.value })) });
  const claimed = Sk.claimedFromCoursework(form.coursework, role.skills);
  const found = role.skills.filter(s => claimed[s.id].claimed > 0);

  const submit = e => {
    e.preventDefault();
    const saved = db.profile.set({ ...form, name: form.name.trim().slice(0, 80), major: form.major.trim().slice(0, 100), year: form.year.trim().slice(0, 10) });
    if (!saved) { toast(db.lastError || 'Could not save on this device'); return; }
    refresh();
  };

  return (
    <>
      <section className="hero">
        <h1>Turn what you studied into proof you can do the job.</h1>
        <div className="row" style={{ marginTop: 14 }}>
          <button type="button" onClick={demo.start} disabled={demo.busy}>{demo.busy ? 'Loading demo...' : 'Try the 60-second demo'}</button>
          <a className="btn alt" href="/verify">I am an employer: verify a credential</a>
        </div>
        <p>Employers want experience and evidence. SkillBridge shows which skills your degree gives you, lets you practise real workplace tasks, and issues tamper-proof evidence an employer can check in seconds.</p>
      </section>
      <form className="card" onSubmit={submit}>
        <h2>Create your profile</h2>
        <p className="small dim">It is saved only in this browser. No account, no password.</p>
        <label htmlFor="f-name">Your name</label><input type="text" required maxLength={80} autoComplete="name" {...field('name')} />
        <div className="grid two">
          <div><label htmlFor="f-major">Degree or major</label><input type="text" maxLength={100} placeholder="e.g. Computer Science" {...field('major')} /></div>
          <div><label htmlFor="f-year">Graduation year</label><input type="text" maxLength={10} placeholder="2026" {...field('year')} /></div>
        </div>
        <label htmlFor="f-role">The job you are aiming for</label>
        <select {...field('role')}>{Object.entries(roles || {}).map(([id, r]) => <option key={id} value={id}>{r.title}</option>)}</select>
        <label htmlFor="f-coursework">What you have studied and built <span className="hint">(one per line)</span></label>
        <textarea maxLength={4000} placeholder={'Data Structures and Algorithms\nGit and GitHub workshop'} {...field('coursework')} />
        <div className="chips" aria-live="polite">
          {found.length > 0 && <span className="small dim">Skills your coursework suggests: </span>}
          {found.map(s => <span className="chip" key={s.id}>{s.name}</span>)}
        </div>
        <div className="row"><button type="submit">Show me my skill gaps</button></div>
      </form>
      <RestoreCard />
    </>
  );
}

function Dashboard() {
  const { refresh } = useStore();
  const { profile, role, list, evidence, levels, claimed, best, recommended } = useProgress();
  const atTarget = role.skills.filter(s => (levels[s.id] || { level: 0 }).level >= role.targetLevel).length;
  const queued = db.queue.list().length;
  const done = Object.keys(best).length;
  const demo = db.cache.get('demo');

  const exitDemo = () => {
    if (!window.confirm('Exit the demo and erase the demo data from this browser?')) return;
    api('DELETE', '/api/mine').catch(() => {});
    db.wipe();
    refresh();
  };

  return (
    <>
      {demo && (
        <div className="card" style={{ borderColor: 'var(--accent)' }}>
          <h3 style={{ marginTop: 0 }}>You are viewing a demo student</h3>
          <p className="small dim">Everything here is real: the tasks were graded and the evidence is cryptographically signed.</p>
          <div className="row" style={{ marginTop: 0 }}>
            <a className="btn alt" href="#/jobs">1. Check a job ad</a>
            <a className="btn alt" href="#/portfolio">2. Share the portfolio</a>
            <a className="btn alt" href="/verify">3. Verify as an employer</a>
            <a className="btn alt" href={'#/cohort/' + demo.cohort}>4. Class dashboard</a>
            <button className="danger" type="button" onClick={exitDemo}>Exit demo</button>
          </div>
        </div>
      )}
      <h1>Hi {profile.name.split(' ')[0]}, here is your path to {role.title}</h1>
      {queued > 0 && <div className="notice warn">{plural(queued, 'saved answer')} will be submitted automatically when you are back online.</div>}
      <div className="grid three">
        <div className="card stat"><b>{evidence.length}</b>pieces of verified evidence</div>
        <div className="card stat"><b>{atTarget}/{role.skills.length}</b>skills at employer level</div>
        <div className="card stat"><b>{done}/{list.length}</b>practice tasks passed</div>
      </div>
      <section className="card">
        <h2>Your skill map</h2>
        <p className="dim">Employers trust proof, not course titles. Grey shows what your coursework suggests. Teal shows what you have actually proven.</p>
        <SkillMap role={role} levels={levels} claimed={claimed} />
      </section>
      <section>
        <h2>{done ? 'Best next tasks to close your gaps' : 'Start here'}</h2>
        <div className="grid two">{recommended.map(t => <TaskCard key={t.id} task={t} best={best} />)}</div>
      </section>
    </>
  );
}

export default function Skills({ startDemo }) {
  const demo = useDemo();
  const started = useRef(false);
  useEffect(() => { if (startDemo && !started.current) { started.current = true; demo.start(); } });
  const warning = !db.persistent && <div className="notice bad">Your browser is blocking storage. Your progress will be lost when you close this tab.</div>;
  return <>{warning}{db.profile.get() ? <Dashboard /> : <Onboard demo={demo} />}</>;
}
