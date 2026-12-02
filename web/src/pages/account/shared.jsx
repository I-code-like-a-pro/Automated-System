import { db, fmtDate } from '../../lib.js';
import { useStore } from '../../store.jsx';
import { SkillChips } from '../../components.jsx';
import Skills from '../Skills.jsx';

export function useCopy() {
  const { toast } = useStore();
  return async (text, label) => {
    try { await navigator.clipboard.writeText(text); toast((label || 'Text') + ' copied'); } catch { window.prompt('Copy this:', text); }
  };
}

export function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Pages that need a profile show onboarding until there is one.
export function RequireProfile({ page: Page }) {
  useStore(); // re-render after LocalDB changes
  return db.profile.get() ? <Page /> : <Skills />;
}

export function StorageWarning() {
  if (db.persistent) return null;
  return <div className="notice bad">Your browser is blocking storage (private mode?). Your progress will be lost when you close this tab. Use a normal window, and download a backup from Profile.</div>;
}

const MODE_LABEL = { ai: 'AI-assessed', rubric: 'Checklist-assessed', auto: 'Auto-graded' };

export function EvidenceCard({ evidence: e, copy = true }) {
  const copyText = useCopy();
  const url = location.origin + '/verify/' + e.id;
  return (
    <article className="card evidence">
      <div className="top"><h3 style={{ margin: 0 }}>{e.taskTitle}</h3><span><span className={'pill ' + e.level}>{e.level}</span>{' '}<b>{e.score}%</b></span></div>
      <div className="meta"><span>{fmtDate(e.issuedAt)}</span><span>{MODE_LABEL[e.graderMode] || ''}</span>{e.timeSpentSec ? <span>{Math.max(1, Math.round(e.timeSpentSec / 60))} min</span> : null}</div>
      <SkillChips skills={e.skills} />
      <details>
        <summary>What was assessed</summary>
        {e.rubric.map((r, i) => <div className="rub" key={r.id || i}><span>{r.label}</span><b>{Math.round(r.score * 100)}%</b></div>)}
        {e.feedback && <p className="small dim">{e.feedback}</p>}
      </details>
      <div className="row noprint" style={{ marginTop: 4 }}>
        <a className="btn alt" href={'/verify/' + e.id}>Verify</a>
        {copy && <button type="button" className="alt" onClick={() => copyText(url, 'Verification link')}>Copy link</button>}
      </div>
    </article>
  );
}
