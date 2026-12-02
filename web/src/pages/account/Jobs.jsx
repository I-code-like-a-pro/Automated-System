import { useEffect, useRef, useState } from 'react';
import { db, pct } from '../../lib.js';
import { useProgress } from '../../store.jsx';
import { TaskCard } from '../../components.jsx';

// window.JobMatch comes from public/jobmatch.js, loaded by index.html.

function RequirementBar({ f }) {
  return (
    <div className="skill">
      <div className="skill-head"><b>{f.name}</b><span className="dim">Ad asks for ~{f.requirement} · you have proven {f.level}{f.met ? ' ✓' : ''}</span></div>
      <div className="bar" role="img" aria-label={f.name + ': proven ' + f.level + ' of ' + f.requirement + ' required'}>
        <i className={f.met ? 'verified' : 'claimed'} style={{ width: pct(f.level) + '%' }} />
        <u className="target" style={{ left: pct(f.requirement) + '%' }} />
      </div>
    </div>
  );
}

function Result({ res, name, best, onReset }) {
  const deg = Math.round(res.readiness * 3.6);
  return (
    <>
      <section className="card">
        <div className="row" style={{ marginTop: 0, alignItems: 'center' }}>
          <div className="ring" role="img" aria-label={res.readiness + ' percent ready'} style={{ background: 'conic-gradient(var(--accent) ' + deg + 'deg, var(--line) 0)' }}><span>{res.readiness}%</span></div>
          <div>
            <h2 style={{ margin: 0 }}>{res.readiness >= 80 ? 'You are well prepared for ' + name : res.readiness >= 50 ? 'You are part of the way there for ' + name : 'Here is how to get ready for ' + name}</h2>
            <p className="dim" style={{ margin: '4px 0 0' }}>Readiness compares what the ad asks for with what you have proven with signed evidence. It is guidance, not a hiring prediction.</p>
          </div>
        </div>
        {!res.found.length && <div className="notice warn">No skills SkillBridge assesses were found in this ad.</div>}
      </section>
      {res.found.length > 0 && (
        <section className="card">
          <h2>What this ad asks for</h2>
          {res.found.map(f => <RequirementBar key={f.skillId} f={f} />)}
          <div className="legend"><span className="l-verified">Requirement met</span><span className="l-claimed">Proven so far</span><span className="l-target">What the ad needs</span></div>
        </section>
      )}
      {res.gaps.length > 0 && (
        <section className="card">
          <h2>Close the gap: about {res.planMinutes} minutes of practice</h2>
          <p className="dim">These tasks target the skills this ad needs most that you have not yet proven.</p>
          <div className="grid two">{res.plan.map(t => <TaskCard key={t.id} task={t} best={best} />)}</div>
        </section>
      )}
      {res.strengths.length > 0 && (
        <section className="card">
          <h2>Your strengths for this role</h2>
          <div className="chips">{res.strengths.map(s => <span className="chip" key={s.skillId}>{s.name}</span>)}</div>
          <p className="small dim">Lead with these in your application, and link the evidence.</p>
        </section>
      )}
      {res.notAssessed.length > 0 && (
        <section className="card">
          <h2>Also in the ad (not assessed here)</h2>
          <div className="chips">{res.notAssessed.map(x => <span className="chip" key={x} style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}>{x}</span>)}</div>
          <p className="small dim">SkillBridge does not test these yet. Build a small project with them and put it on your CV so the gap is not a surprise.</p>
        </section>
      )}
      <div className="row noprint"><a className="btn" href="#/pack">Build my application pack</a><button type="button" className="alt" onClick={onReset}>Analyse another ad</button></div>
    </>
  );
}

export function Jobs() {
  const { role, list, evidence, levels, best } = useProgress();
  const [text, setText] = useState('');
  const [output, setOutput] = useState(null); // { error } or { res, name }
  const out = useRef(null);
  const JobMatch = window.JobMatch;

  useEffect(() => { if (output && output.res) out.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [output]);

  const run = (ad, title) => {
    const res = JobMatch.analyse(ad, role, levels, list, evidence);
    if (res.error) { setOutput({ error: res.error }); return; }
    const name = title || 'this role';
    db.cache.set('lastJob', { title: name, at: new Date().toISOString(), result: res });
    setOutput({ res, name });
  };
  const reset = () => { setText(''); setOutput(null); window.scrollTo(0, 0); };
  const last = db.cache.get('lastJob');

  return (
    <>
      <h1>Are you ready for this job?</h1>
      <p className="dim">Paste a real job ad. You will see which skills it asks for, how ready you are, and the quickest practice to close the gaps. The ad text stays on this device.</p>
      <div className="card">
        <p className="small dim" style={{ margin: '0 0 6px' }}>No ad handy? Try an example:</p>
        <div className="chips">{JobMatch.SAMPLES.map(s => <button className="chip btnish" type="button" key={s.id} onClick={() => { setText(s.text); run(s.text, s.title); }}>{s.title}</button>)}</div>
        <label htmlFor="job-text">Job ad</label>
        <textarea id="job-text" aria-label="Job ad text" placeholder="Paste a job ad here: responsibilities, requirements, everything..." style={{ minHeight: 180 }} value={text} onChange={e => setText(e.target.value)} />
        <div className="row"><button type="button" onClick={() => run(text, (text.split('\n')[0] || '').trim().slice(0, 60))}>Check my readiness</button></div>
      </div>
      <div aria-live="polite" ref={out}>
        {output && output.error && <div className="notice warn">{output.error}</div>}
        {output && output.res && <Result res={output.res} name={output.name} best={best} onReset={reset} />}
      </div>
      {last && <p className="small dim">Last analysed: {last.title}. <a href="#/pack">Open that application pack</a></p>}
    </>
  );
}
