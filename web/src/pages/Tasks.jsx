import { useState } from 'react';
import { TYPE_LABEL, classic } from '../lib.js';
import { useProgress, useStore } from '../store.jsx';
import { TaskCard } from '../components.jsx';

export default function Tasks() {
  const { tasks, health } = useStore();
  const { role, best } = useProgress();
  const [skill, setSkill] = useState('');
  const [type, setType] = useState('');
  const [text, setText] = useState('');
  const items = tasks.filter(t => (!skill || t.skills[skill]) && (!type || t.type === type) && (!text || (t.title + t.brief).toLowerCase().includes(text.toLowerCase())));

  return (
    <>
      <h1>Practice like it is your first week</h1>
      <p className="dim">Each task comes as a brief from a colleague. Passing one (60% or more) earns signed evidence for your portfolio. No time limit, and you can retry.</p>
      {health.ai && <div className="card"><p className="small dim">Want a brand-new task written by AI? That tool is still in the <a href={classic('#/tasks')}>original app</a>.</p></div>}
      <div className="card">
        <div className="chips" role="group" aria-label="Filter by skill">
          {[{ id: '', name: 'All skills' }, ...role.skills].map(s => <button type="button" key={s.id} className="chip btnish" aria-pressed={skill === s.id} onClick={() => setSkill(s.id)}>{s.name}</button>)}
        </div>
        <div className="row">
          <select aria-label="Task type" value={type} onChange={e => setType(e.target.value)}>
            <option value="">All types</option>
            {Object.entries(TYPE_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
          <input type="search" placeholder="Search tasks" aria-label="Search tasks" style={{ maxWidth: 260 }} value={text} onChange={e => setText(e.target.value)} />
        </div>
      </div>
      <div className="grid two">
        {items.length ? items.map(t => <TaskCard key={t.id} task={t} best={best} />) : <p className="dim">No tasks match. Try clearing the filters.</p>}
      </div>
    </>
  );
}
