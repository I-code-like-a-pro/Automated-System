import { useEffect, useState } from 'react';
import { db } from '../../lib.js';
import { useStore } from '../../store.jsx';
import { errText, runJob } from './helpers.js';
import { Problem, Rich, Sources, Status, failed, ticker, useCourse, working } from './ui.jsx';

const findLessons = course => course.modules.flatMap(m => m.lessons.map(l => ({ ...l, module: m })));

function LessonView({ lesson, cid, lid, flat, at, back }) {
  const { toast, refresh } = useStore();
  const meta = flat[at], prev = flat[at - 1], nxt = flat[at + 1];
  const done = db.learn.progress(cid).lessonsDone.includes(lid);
  const lastInModule = !nxt || nxt.module.id !== meta.module.id;
  const markDone = () => { db.learn.markLesson(cid, lid); refresh(); toast('Lesson marked complete'); };

  return (
    <>
      {back}
      <div className="meta"><span>{'Module: ' + meta.module.title}</span><span>{'Lesson ' + (at + 1) + ' of ' + flat.length}</span><span>{meta.minutes + ' min read'}</span></div>
      <h1>{lesson.title}</h1>
      <p className="lead">{lesson.intro}</p>
      {lesson.sections.map((s, i) => <section className="card" key={i}><h2>{s.heading}</h2><Rich text={s.body} /></section>)}
      <section className="card callout">
        <div className="small dim">Worked example</div>
        <h2>{lesson.example.title}</h2>
        <p><b>Situation: </b>{lesson.example.scenario}</p>
        <Rich text={lesson.example.walkthrough} />
      </section>
      <section className="card">
        <h2>Key terms</h2>
        <dl className="terms">{lesson.keyTerms.flatMap((k, i) => [<dt key={'t' + i}>{k.term}</dt>, <dd key={'d' + i}>{k.meaning}</dd>])}</dl>
      </section>
      <section className="card">
        <h2>Check yourself</h2>
        {lesson.checks.map((c, i) => <details className="check" key={i}><summary>{c.question}</summary><p>{c.answer}</p></details>)}
      </section>
      <section className="card"><h2>Recap</h2><ul>{lesson.recap.map((r, i) => <li key={i}>{r}</li>)}</ul></section>
      <Sources sources={lesson.sources} via={lesson.research} />
      <div className="row">
        <button type="button" onClick={markDone}>{done ? '✓ Completed' : 'Mark as complete'}</button>
        {prev && <a className="btn alt" href={'/#/lesson/' + cid + '/' + prev.id}>← Previous</a>}
        {nxt && !lastInModule
          ? <a className="btn" href={'/#/lesson/' + cid + '/' + nxt.id}>Next lesson →</a>
          : <a className="btn" href={'/#/quiz/' + cid + '/' + meta.module.id}>Take the module quiz →</a>}
        {nxt && lastInModule && <a className="btn alt" href={'/#/lesson/' + cid + '/' + nxt.id}>Skip to next module</a>}
      </div>
    </>
  );
}

/* the offline copy if there is one, otherwise ask the AI to write the lesson and keep a copy */
function LessonLoader({ course, cid, lid, flat, at }) {
  const [lesson, setLesson] = useState(() => { const local = db.learn.doc(cid); return (local && local.lessons && local.lessons[lid]) || null; });
  const [status, setStatus] = useState(null);
  const [broken, setBroken] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (lesson) { db.learn.putDoc(cid, {}); return undefined; } // marks the course as recently used
    const controller = new AbortController(), { signal } = controller;
    const run = async () => {
      setBroken(false);
      if (!navigator.onLine) { setStatus(failed('This lesson has not been downloaded yet. Connect to the internet to open it.')); return; }
      setStatus(working('Your tutor is writing this lesson... (usually under a minute)'));
      try {
        const written = (await runJob('POST', '/api/courses/' + cid + '/lessons/' + lid, null, ticker(setStatus, 'Your tutor is writing this lesson...'), signal)).lesson;
        db.learn.putDoc(cid, { lessons: { [lid]: written } });
        setLesson(written);
        window.scrollTo(0, 0);
      } catch (e) {
        if (signal.aborted) return;
        setStatus(failed(errText(e)));
        setBroken(true);
      }
    };
    const timer = setTimeout(run, 0); // so a mount that is immediately undone sends nothing
    return () => { clearTimeout(timer); controller.abort(); };
  }, [cid, lid, attempt, lesson]);

  const back = <p><a href={'/#/course/' + cid}>{'← ' + course.title}</a></p>;
  if (lesson) return <LessonView lesson={lesson} cid={cid} lid={lid} flat={flat} at={at} back={back} />;
  return (
    <>
      {back}
      <h1>{flat[at].title}</h1>
      <div className="card">
        <Status status={status}>
          {broken && (
            <div className="row">
              <button type="button" onClick={() => setAttempt(n => n + 1)}>Try again</button>
              <a className="btn alt" href={'/#/course/' + cid}>Back to the course</a>
            </div>
          )}
        </Status>
      </div>
    </>
  );
}

export default function Lesson({ cid, lid }) {
  const loaded = useCourse(cid);
  if (!loaded) return <p className="loading">Opening the lesson...</p>;
  if (loaded.error) return <Problem title="Course not found" text={loaded.error} />;
  const flat = findLessons(loaded.course), at = flat.findIndex(l => l.id === lid);
  if (at < 0) return <Problem title="Lesson not found" href={'/#/course/' + cid} link="Back to the course" />;
  return <LessonLoader course={loaded.course} cid={cid} lid={lid} flat={flat} at={at} />;
}
