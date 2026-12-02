import { Share, db } from '../../lib.js';
import { useProgress, useStore } from '../../store.jsx';
import { EvidenceCard, download } from './shared.jsx';

export function Pack() {
  const { toast } = useStore();
  const { profile: p, role, evidence } = useProgress();
  const last = db.cache.get('lastJob');
  if (!last) {
    return <div className="card"><h2>Analyse a job ad first</h2><p>Your application pack is built from the skills a specific job asks for.</p><a className="btn" href="#/jobs">Check my readiness</a></div>;
  }
  const res = last.result;
  const chosen = window.JobMatch.pack(res, evidence);
  const others = evidence.length - chosen.length;
  const save = () => {
    download('skillbridge-application-pack.json', Share.fileJson(chosen, { name: p.name, major: p.major, year: p.year, appliedFor: last.title }));
    toast('Pack file downloaded. Employers can check it offline at /verify.');
  };
  return (
    <>
      <div className="card">
        <h1>Application pack</h1>
        <p className="dim">For: {last.title}</p>
        <h2>{p.name}</h2>
        <p className="dim">{[p.major, p.year, role.title].filter(Boolean).join(' · ')}</p>
        <p>Readiness for this role: <b>{res.readiness}%</b>. Skills this role asks for that are already proven: <b>{res.strengths.map(s => s.name).join(', ') || 'none yet'}</b>.</p>
        {res.gaps.length > 0 && <p className="small dim">Still building: {res.gaps.map(g => g.name).join(', ')}.</p>}
        <div className="row noprint"><button type="button" onClick={() => window.print()}>Print or save as PDF</button><button type="button" className="alt" onClick={save}>Download verifiable file</button></div>
      </div>
      <h2>Evidence relevant to this job ({chosen.length})</h2>
      {chosen.length
        ? <div className="grid two">{chosen.map(e => <EvidenceCard key={e.id} evidence={e} />)}</div>
        : <div className="card"><p>You have no evidence yet for the skills this job asks for.</p><a className="btn" href="#/jobs">See your practice plan</a></div>}
      {others > 0 && <p className="small dim noprint">{others} other piece{others === 1 ? '' : 's'} of evidence left out because they are not relevant to this ad.</p>}
    </>
  );
}
