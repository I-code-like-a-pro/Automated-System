// Simulations home: hero, my simulations in progress, the catalogue and "try any job".
import { useEffect, useRef, useState } from 'react';
import { api, db } from '../../lib.js';
import { useStore } from '../../store.jsx';
import { OrgTile, Rail, StatusBox, Wrap } from './parts.jsx';
import { CANCEL, SUGGESTIONS, errText, runJob, tickText, useAlive } from './util.js';

function SimCard({ sim: s }) {
  return (
    <a className="course" href={'/#/sim/' + s.id}>
      <OrgTile name={s.company.name} big />
      <div><div className="o">{s.company.name + (s.sample ? ' · hand-written sample' : '')}</div><div className="n">{s.title}</div><div className="m">Career simulation · 1 to 3 workdays · Certificate</div></div>
    </a>
  );
}

function RunCard({ run }) {
  const done = run.days.filter(d => d.completed).length, nextDay = Math.min(done + 1, run.daysTotal);
  return (
    <div className="card">
      <div className="runrow">
        <div>
          <div className="small muted">{run.company}</div><b>{run.title}</b>
          <div className="small muted">{run.certificateId ? 'Certificate earned' : run.completed ? 'All days done' : 'Day ' + nextDay + ' of ' + run.daysTotal + ' · ' + done + ' completed'}</div>
        </div>
        {run.certificateId
          ? <a className="btn out sm" href={'/#/certificate/' + run.certificateId}>View certificate</a>
          : <a className="btn pri sm" href={'/#/run/' + run.id}>{run.completed ? 'Get certificate' : done || run.days[0].clockedIn ? 'Continue' : 'Start'}</a>}
      </div>
    </div>
  );
}

function CreateForm() {
  const { health } = useStore();
  const alive = useAlive();
  const [job, setJob] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const input = useRef(null);

  const make = async ev => {
    ev.preventDefault();
    if (job.trim().length < 3) { setStatus({ bad: true, text: 'Type the job you want to try first.' }); return; }
    if (!navigator.onLine) { setStatus({ bad: true, text: 'Creating a simulation needs a connection.' }); return; }
    setBusy(true); setStatus({ text: 'Building your company, team and first day... (usually under a minute)' });
    try {
      const r = await runJob('POST', '/api/sims', { job: job.trim() }, (ms, slow) => setStatus({ text: tickText('Building your company and team...', ms, slow) }), alive);
      location.href = '/#/sim/' + r.sim.id;
    } catch (e) {
      if (e === CANCEL || !alive()) return;
      setStatus({ bad: true, text: errText(e) }); setBusy(false);
    }
  };

  return (
    <div className="card">
      <h2 style={{ fontSize: '20px' }}>Try any job</h2>
      <p className="small muted" style={{ margin: '4px 0 12px' }}>Type a job and the AI invents a company, a manager and a team, then writes your workdays with the real tasks and tools of that job.</p>
      {!(health && health.ai) && <div className="notice warn">Creating new simulations needs the AI, which is not set up on this server. The samples below still work.</div>}
      <form onSubmit={make}>
        <div className="field" style={{ marginTop: '0' }}>
          <input type="text" id="job" maxLength={80} placeholder="e.g. Nurse, Accountant, Electrician apprentice" aria-label="Job to try" ref={input} value={job} onChange={e => setJob(e.target.value)} />
        </div>
        <div className="chips" style={{ marginTop: '12px' }}>
          {SUGGESTIONS.map(s => <button type="button" className="pill" key={s} onClick={() => { setJob(s); input.current.focus(); }}>{s}</button>)}
        </div>
        <div style={{ marginTop: '14px' }}><button className="btn pri" type="submit" disabled={busy}>Create my simulation</button></div>
      </form>
      <StatusBox status={status} />
    </div>
  );
}

export default function SimHome() {
  const [sims, setSims] = useState(null);
  const [runs, setRuns] = useState([]);
  const catalogue = useRef(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try { const r = await api('GET', '/api/sims'); db.cache.set('simList', r.sims); if (live) setSims(r.sims); }
      catch { if (live) setSims(db.cache.get('simList', [])); }
      if (!live) return;
      try { const r = await api('GET', '/api/runs'); if (live) setRuns(r.runs); } // my simulations in progress
      catch { /* offline or not started: no list */ }
    })();
    return () => { live = false; };
  }, []);

  return (
    <Wrap>
      <section className="hero">
        <div>
          <h1>Get work experience before your first job</h1>
          <p>Clock in, handle real tasks, make tough calls and clock out. Earn a certificate that shows what you can actually do.</p>
          <button className="btn white" type="button" onClick={() => catalogue.current.scrollIntoView({ behavior: 'smooth' })}>Explore simulations</button>
        </div>
        <div className="widget" aria-hidden="true">
          <div className="xs" style={{ color: '#c9d6ff' }}>Monday · Your new workplace</div>
          <div className="t">8:52 AM</div>
          <div className="l"><span className="dot" />Clocked in · 8 minutes early</div>
          <div className="l"><span className="dot b" />9:30 Team chat with your manager</div>
          <div className="l"><span className="dot a" />11:30 Decision needed</div>
        </div>
      </section>
      <div>
        {runs.length > 0 && (
          <section className="sect">
            <h2>My simulations</h2>
            <div style={{ height: '12px' }} />
            <div className="cards">{runs.map(run => <RunCard run={run} key={run.id} />)}</div>
          </section>
        )}
      </div>
      <section className="sect" id="sims" ref={catalogue}>
        <div className="panel">
          <div className="head"><h2>Start a simulation</h2><span className="small muted" id="simcount">{sims ? sims.length + ' available' : ''}</span></div>
          <div className="cards">
            {sims && (sims.length ? sims.map(s => <SimCard sim={s} key={s.id} />) : <p className="muted">No simulations yet. Create the first one below.</p>)}
          </div>
        </div>
      </section>
      <section className="sect"><CreateForm /></section>
      <section className="sect"><h2>A workday in 10 to 15 minutes</h2><div style={{ height: '12px' }} /><Rail /></section>
    </Wrap>
  );
}
