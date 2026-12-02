import { isNetworkError, pct, plural } from '../../lib.js';
import { EvidenceCard } from './shared.jsx';
import { useGet } from './useGet.js';

export function PublicPortfolio({ pid }) {
  const { loading, data: pf, error } = useGet('/api/portfolio/' + encodeURIComponent(pid));
  if (loading) return <p className="loading">Loading portfolio...</p>;
  if (error) return <div className="card"><h2>Portfolio not available</h2><p>{isNetworkError(error) ? 'You appear to be offline.' : error.message}</p></div>;
  return (
    <>
      <div className="card">
        <h1>{pf.student.name}</h1>
        <p className="dim">{[pf.student.major, pf.student.year, pf.student.roleTitle].filter(Boolean).join(' · ')}</p>
        <p className="small dim">Verified skills only. Each item links to an independently checkable credential.</p>
        {pf.skills.map(s => {
          const v = pf.levels[s.id] || { level: 0, tasksDone: 0 };
          return (
            <div className="skill" key={s.id}>
              <div className="skill-head"><b>{s.name}</b><span className="dim">{v.level} · {plural(v.tasksDone, 'task')}</span></div>
              <div className="bar"><i className="verified" style={{ width: pct(v.level) + '%' }} /><u className="target" style={{ left: pct(pf.targetLevel) + '%' }} /></div>
            </div>
          );
        })}
        <div className="row noprint"><button type="button" className="alt" onClick={() => window.print()}>Print or save as PDF</button></div>
      </div>
      <h2>Evidence ({pf.evidence.length})</h2>
      <div className="grid two">{pf.evidence.map(e => <EvidenceCard key={e.id} evidence={e} copy={false} />)}</div>
    </>
  );
}
