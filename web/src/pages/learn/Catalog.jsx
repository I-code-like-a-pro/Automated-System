import { useEffect, useRef, useState } from 'react';
import { api, db, fmtDate, isNetworkError } from '../../lib.js';
import { useStore } from '../../store.jsx';
import { LEVEL_LABEL, errText, runJob, useAbort } from './helpers.js';
import { Status, failed, ticker, working } from './ui.jsx';

const SUGGESTIONS = ['Personal finance basics', 'Introduction to marketing', 'Public speaking', 'Spanish for beginners', 'First aid essentials', 'Project management', 'Data analysis with spreadsheets', 'Climate science'];

function CourseCard({ course: c, started }) {
  return (
    <article className="card course">
      <div className="meta">
        <span className="pill Proficient">{LEVEL_LABEL[c.level] || c.level}</span>
        {c.sample && <span className="pill Strong">Sample · works without AI</span>}
        <span>{c.modules + ' modules · ' + c.lessons + ' lessons'}</span>
      </div>
      <h3><a href={'/#/course/' + c.id}>{c.title}</a></h3>
      <p className="small dim">{c.summary}</p>
      <a className="btn alt" href={'/#/course/' + c.id} style={{ alignSelf: 'flex-start' }}>{started ? 'Continue' : 'View course'}</a>
    </article>
  );
}

export default function Catalog() {
  const { health } = useStore();
  const [courses, setCourses] = useState(null);
  const [serverAi, setServerAi] = useState(undefined);
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState('beginner');
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const topicBox = useRef(null);
  const abort = useAbort();

  useEffect(() => {
    let live = true;
    api('GET', '/api/courses').then(r => {
      db.cache.set('courseList', r.courses);
      if (!live) return;
      setCourses(r.courses);
      if (r.aiOn !== undefined) setServerAi(r.aiOn);
    }).catch(e => {
      if (!live) return;
      setCourses(db.cache.get('courseList', []));
      if (!isNetworkError(e)) setStatus(failed(e.message));
    });
    return () => { live = false; };
  }, []);

  const create = async ev => {
    ev.preventDefault();
    if (topic.trim().length < 3) { setStatus(failed('Type what you want to learn first.')); return; }
    if (!navigator.onLine) { setStatus(failed('Creating a course needs a connection.')); return; }
    const { signal } = abort.current;
    setBusy(true);
    setStatus(working('Designing your course... (usually under a minute)'));
    try {
      const r = await runJob('POST', '/api/courses', { topic: topic.trim(), level, sourceUrl: url.trim() || undefined }, ticker(setStatus, 'Designing your course...'), signal);
      db.learn.putDoc(r.course.id, { course: r.course });
      db.learn.save(r.course.id, db.learn.progress(r.course.id));
      location.href = '/#/course/' + r.course.id;
    } catch (e) {
      if (signal.aborted) return;
      setStatus(failed(errText(e)));
      setBusy(false);
    }
  };

  const aiOn = serverAi === undefined ? health.ai : serverAi;
  const mine = db.learn.all();
  const certs = db.certs.list();
  const q = query.toLowerCase();
  const shown = (courses || []).filter(c => !q || (c.title + ' ' + c.topic + ' ' + c.summary).toLowerCase().includes(q));

  return (
    <>
      <section className="hero">
        <h1>Learn anything. Prove it.</h1>
        <p>Short courses on any subject, built by AI with real examples from the web. Read the lessons, practise with quizzes, pass the final exam and earn a certificate anyone can verify.</p>
      </section>
      <form className="card" onSubmit={create}>
        <h2>What do you want to learn?</h2>
        {!aiOn && <div className="notice warn">Creating new courses needs the AI, which is not set up on this server. You can still open the courses below.</div>}
        <input type="text" id="topic" ref={topicBox} maxLength={120} placeholder="e.g. Introduction to accounting, Spanish for beginners, Nursing basics" aria-label="What do you want to learn?" value={topic} onChange={e => setTopic(e.target.value)} />
        <div className="chips">
          {SUGGESTIONS.map(s => <button key={s} type="button" className="chip btnish" onClick={() => { setTopic(s); topicBox.current.focus(); }}>{s}</button>)}
        </div>
        <div className="row">
          <label htmlFor="lvl" className="hint" style={{ margin: 0 }}>Level</label>
          <select id="lvl" aria-label="Your level" value={level} onChange={e => setLevel(e.target.value)}>
            {Object.entries(LEVEL_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <button type="submit" disabled={busy}>Create my course</button>
        </div>
        <details>
          <summary>Base it on a web page (optional)</summary>
          <p className="small dim">Paste the address of a syllabus, article or guide and the course will follow it. Only public pages work.</p>
          <input type="text" placeholder="https://... (optional)" aria-label="Web page to base the course on" value={url} onChange={e => setUrl(e.target.value)} />
        </details>
        <Status status={status} />
      </form>
      {certs.length > 0 && (
        <section>
          <h2>My certificates</h2>
          <div className="grid two">
            {certs.map(c => (
              <article className="card" key={c.id}>
                <h3>{c.courseTitle || (c.jobTitle + ' simulation')}</h3>
                <p className="small dim">{c.grade + ' · ' + c.overallScore + '% · ' + fmtDate(c.issuedAt)}</p>
                <a className="btn alt" href={'/#/certificate/' + c.id}>View certificate</a>
              </article>
            ))}
          </div>
        </section>
      )}
      <section>
        <h2>Courses</h2>
        <input type="search" placeholder="Search courses" aria-label="Search courses" style={{ maxWidth: '320px', marginBottom: '12px' }} value={query} onChange={e => setQuery(e.target.value)} />
        <div className="grid two">
          {courses && (shown.length
            ? shown.map(c => <CourseCard key={c.id} course={c} started={Boolean(mine[c.id])} />)
            : <p className="dim">{courses.length ? 'No course matches. Try other words, or create it above.' : 'No courses yet. Create the first one above.'}</p>)}
        </div>
      </section>
    </>
  );
}
