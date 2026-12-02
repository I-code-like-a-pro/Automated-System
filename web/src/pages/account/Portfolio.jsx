import { Share, api, isNetworkError, pct } from '../../lib.js';
import { useProgress, useStore } from '../../store.jsx';
import { EvidenceCard, download, useCopy } from './shared.jsx';
import { setPortfolio, usePortfolio } from './sync.js';

// The skill map without coursework claims: only what has been proven.
function VerifiedSkillMap({ role, levels }) {
  return (
    <div>
      {role.skills.map(s => {
        const v = levels[s.id] || { level: 0, tasksDone: 0, tasksAvailable: 0 };
        return (
          <div className="skill" key={s.id}>
            <div className="skill-head"><b>{s.name}</b><span className="dim">Verified {v.level} · {v.tasksDone}/{v.tasksAvailable} tasks</span></div>
            <div className="bar" role="img" aria-label={s.name + ': verified ' + v.level + ' out of 100, target ' + role.targetLevel}>
              <i className="verified" style={{ width: pct(v.level) + '%' }} />
              <u className="target" style={{ left: pct(role.targetLevel) + '%' }} />
            </div>
            <p className="small dim" style={{ margin: '2px 0 0' }}>{s.desc}</p>
          </div>
        );
      })}
      <div className="legend"><span className="l-verified">Verified by graded evidence</span><span className="l-target">Level employers expect ({role.targetLevel})</span></div>
    </div>
  );
}

export function Portfolio() {
  const { toast } = useStore();
  const { profile: p, role, evidence, levels } = useProgress();
  const shared = usePortfolio();
  const copyText = useCopy();
  const isPublic = Boolean(shared && shared.isPublic);
  const shareUrl = shared && shared.publicId ? location.origin + '/p/' + shared.publicId : '';

  const togglePublic = async () => {
    try {
      const res = await api('POST', '/api/publish', { public: !isPublic, name: p.name, major: p.major, year: p.year, role: p.role });
      setPortfolio({ ...(shared || {}), ...res });
      toast(res.isPublic ? 'Portfolio is now public' : 'Portfolio is private again');
    } catch (e) { toast(isNetworkError(e) ? 'Sharing needs an internet connection' : e.message); }
  };
  const saveFile = () => {
    download('skillbridge-portfolio.json', Share.fileJson(evidence, { name: p.name, major: p.major, year: p.year }));
    toast('Portfolio file downloaded');
  };

  return (
    <>
      <h1>Your skill passport</h1>
      <div className="card"><h2>{p.name}</h2><p className="dim">{[p.major, p.year, role.title].filter(Boolean).join(' · ')}</p><VerifiedSkillMap role={role} levels={levels} /></div>
      <div className="card noprint">
        <h2>Sharing</h2>
        <div>
          <p>{isPublic ? 'Your portfolio is public: anyone with the link sees the name, degree, skill levels and evidence below. Nothing else (no coursework) is published.' : 'Your portfolio is private. Employers can still verify any single evidence link you send them.'}</p>
          {isPublic && <p><code className="id">{shareUrl}</code></p>}
          <div className="row">
            <button type="button" onClick={togglePublic}>{isPublic ? 'Make private' : 'Make public'}</button>
            {isPublic && <button type="button" className="alt" onClick={() => copyText(shareUrl, 'Portfolio link')}>Copy link</button>}
          </div>
        </div>
        <div className="row"><button type="button" className="alt" onClick={() => window.print()}>Print or save as PDF</button><button type="button" className="alt" onClick={saveFile}>Download portfolio file</button></div>
      </div>
      <h2>Evidence ({evidence.length})</h2>
      {evidence.length
        ? <div className="grid two">{evidence.map(e => <EvidenceCard key={e.id} evidence={e} />)}</div>
        : <div className="card"><p>No evidence yet. Pass a practice task and it will appear here, signed and ready to share.</p><a className="btn" href="#/tasks">Browse tasks</a></div>}
    </>
  );
}
