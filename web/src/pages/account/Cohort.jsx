import { fmtDate, isNetworkError, pct } from '../../lib.js';
import { useCopy } from './shared.jsx';
import { useGet } from './useGet.js';

// University class dashboard: anonymous, aggregate-only.
export function Cohort({ code }) {
  const { loading, data: d, error } = useGet('/api/cohort/' + encodeURIComponent(code));
  const copyText = useCopy();
  if (loading) return <p className="loading">Loading class dashboard...</p>;
  if (error) {
    return <div className="card"><h2>Class not found</h2><p>{isNetworkError(error) ? 'You appear to be offline.' : error.message}</p><p className="small dim">Check the class code, or ask your university for it.</p></div>;
  }
  if (d.locked) {
    return (
      <div className="card">
        <h1>Class {d.code}</h1>
        <div className="notice info">{d.size} of {d.need} students have joined.</div>
        <p>To protect every student's privacy, this dashboard stays empty until at least {d.need} students have joined. Only class-wide averages are ever shown: never names, never individual scores.</p>
        <p className="small dim">Students join from their Profile page by entering this class code.</p>
      </div>
    );
  }
  const gaps = new Set(d.gaps);
  const url = location.origin + '/#/cohort/' + d.code;
  return (
    <>
      <h1>Class skills dashboard</h1>
      <p className="dim">Class {d.code} · {d.roleTitle} track · updated {fmtDate(d.generatedAt)}</p>
      <div className="grid three">
        <div className="card stat"><b>{d.size}</b>students in the class</div>
        <div className="card stat"><b>{d.active}</b>have earned evidence</div>
        <div className="card stat"><b>{d.avgEvidence}</b>average pieces of evidence</div>
      </div>
      <section className="card">
        <h2>Where the class is strong and where it needs support</h2>
        <p className="dim">Class average of verified skill level (not self-reported). The tick marks the level employers expect ({d.targetLevel}).</p>
        {d.skills.map(s => (
          <div className="skill" key={s.id}>
            <div className="skill-head">
              <b>{s.name}{gaps.has(s.id) && <span className="pill Developing" style={{ marginLeft: 8 }}>Biggest gap</span>}</b>
              <span className="dim">Average {s.mean} · {s.atTargetPct}% at employer level · {s.startedPct}% have started</span>
            </div>
            <div className="bar" role="img" aria-label={s.name + ': class average ' + s.mean}><i className="verified" style={{ width: pct(s.mean) + '%' }} /><u className="target" style={{ left: pct(d.targetLevel) + '%' }} /></div>
          </div>
        ))}
        <div className="legend"><span className="l-verified">Class average (verified)</span><span className="l-target">Employer level</span></div>
      </section>
      <section className="card">
        <h2>Suggested focus for the next term</h2>
        <p className="dim">The three weakest skills are {d.gaps.map(id => (d.skills.find(s => s.id === id) || {}).name).join(', ')}. These ready-made workplace exercises target them and could be set as coursework:</p>
        <ul>{d.suggested.map(x => <li key={x.id}><a href={'/#/task/' + x.id}>{x.title}</a></li>)}</ul>
      </section>
      <section className="card">
        <h2>How privacy is protected</h2>
        <ul className="small">
          <li>Joining is voluntary and uses a class code the university shares. Students can leave any time.</li>
          <li>Nothing appears until at least {d.min} students have joined, so no one can be singled out.</li>
          <li>Only class-wide aggregates are shown, with percentages rounded to the nearest 5. No names, no identifiers, no individual scores.</li>
        </ul>
        <div className="row noprint"><button type="button" className="alt" onClick={() => copyText(url, 'Dashboard link')}>Copy dashboard link</button><button type="button" className="alt" onClick={() => window.print()}>Print or save as PDF</button></div>
      </section>
    </>
  );
}
