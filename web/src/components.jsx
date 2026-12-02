import { Sk, TYPE_LABEL, pct, stars } from './lib.js';
import { useProgress } from './store.jsx';

export function SkillChips({ skills }) {
  const { role } = useProgress();
  return <div className="chips">{Object.keys(skills || {}).map(id => <span className="chip" key={id}>{(role.skills.find(s => s.id === id) || { name: id }).name}</span>)}</div>;
}

export function SkillMap({ role, levels, claimed }) {
  return (
    <div>
      {role.skills.map(s => {
        const v = levels[s.id] || { level: 0, tasksDone: 0, tasksAvailable: 0 };
        const c = claimed[s.id] ? claimed[s.id].claimed : 0;
        return (
          <div className="skill" key={s.id}>
            <div className="skill-head"><b>{s.name}</b><span className="dim">Verified {v.level} · Coursework suggests {c} · {v.tasksDone}/{v.tasksAvailable} tasks</span></div>
            <div className="bar" role="img" aria-label={s.name + ': verified ' + v.level + ' out of 100, target ' + role.targetLevel}>
              <i className="claimed" style={{ width: pct(c) + '%' }} />
              <i className="verified" style={{ width: pct(v.level) + '%' }} />
              <u className="target" style={{ left: pct(role.targetLevel) + '%' }} />
            </div>
            <p className="small dim" style={{ margin: '2px 0 0' }}>{s.desc}</p>
          </div>
        );
      })}
      <div className="legend">
        <span className="l-claimed">Suggested by your coursework (not proof)</span>
        <span className="l-verified">Verified by graded evidence</span>
        <span className="l-target">Level employers expect ({role.targetLevel})</span>
      </div>
    </div>
  );
}

export function TaskCard({ task, best }) {
  const done = best[task.id] != null;
  return (
    <article className="card task">
      <h3><a href={'#/task/' + task.id}>{task.title}</a></h3>
      <div className="meta">
        <span title="Difficulty">{stars(task.difficulty)}</span><span>{task.minutes} min</span><span>{TYPE_LABEL[task.type]}</span>
        {task.generated && <span className="pill">AI-written</span>}
        {done && <span className={'pill ' + Sk.levelName(best[task.id])}>Best {best[task.id]}%</span>}
      </div>
      <SkillChips skills={task.skills} />
      <a className="btn alt" href={'#/task/' + task.id} style={{ alignSelf: 'flex-start' }}>{done ? 'Practise again' : 'Start'}</a>
    </article>
  );
}

export function Rubric({ rubric }) {
  return <div>{rubric.map((r, i) => <div className="rub" key={r.id || i}><span>{r.label}</span><b>{Math.round(r.score * 100)}%</b>{r.comment && <small>{r.comment}</small>}</div>)}</div>;
}
