import { useEffect, useState } from 'react';
import { api, db } from '../../lib.js';
import { useStore } from '../../store.jsx';
import { LEVEL_LABEL, errText, firstOpenLesson, learnerName, lessonCount, loadCourse, percentDone, syncProgress, useAbort } from './helpers.js';
import { Problem, ProgressBar, Sources, Status, failed, working } from './ui.jsx';

function Claim({ id }) {
  const { refresh } = useStore();
  const [name, setName] = useState(learnerName);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const abort = useAbort();

  const claim = async () => {
    const studentName = name.trim();
    if (studentName.length < 2) { setStatus(failed('Enter the name to print on the certificate.')); return; }
    const { signal } = abort.current;
    setBusy(true);
    setStatus(working('Issuing your certificate...'));
    try {
      const r = await api('POST', '/api/courses/' + id + '/certificate', { studentName });
      db.cache.set('learnerName', studentName);
      db.certs.put(r.certificate);
      db.learn.save(id, { ...db.learn.progress(id), certId: r.certificate.id });
      refresh();
      if (!signal.aborted) location.href = '/#/certificate/' + r.certificate.id;
    } catch (e) {
      if (signal.aborted) return;
      setStatus(failed(errText(e)));
      setBusy(false);
    }
  };

  return (
    <div>
      <p>You have passed every quiz and the final exam. Enter your name exactly as you want it printed.</p>
      <input type="text" maxLength={80} placeholder="Your full name" aria-label="Name to print on the certificate" value={name} onChange={e => setName(e.target.value)} />
      <div className="row"><button type="button" onClick={claim} disabled={busy}>Get my certificate</button></div>
      <Status status={status} />
    </div>
  );
}

const bestPill = best => 'pill ' + (best >= 70 ? 'Strong' : 'Developing');

export default function Course({ id }) {
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    let live = true;
    (async () => {
      let course;
      try { course = await loadCourse(id); } catch (e) { if (live) setLoaded({ error: errText(e) }); return; }
      const srv = await syncProgress(course);
      if (!live) return;
      const prog = db.learn.progress(id);
      if (!prog.startedAt) db.learn.save(id, prog);
      setLoaded({ course, srv });
    })();
    return () => { live = false; };
  }, [id]);

  if (!loaded) return <p className="loading">Opening the course...</p>;
  if (loaded.error) return <Problem title="Course not found" text={loaded.error} />;

  const { course, srv } = loaded;
  const prog = db.learn.progress(id);
  const next = firstOpenLesson(course), done = percentDone(course), cert = prog.certId ? db.certs.get(prog.certId) : null;
  const quizBest = mid => (prog.quizzes[mid] || {}).best;
  const missing = srv ? srv.missing : null;
  const finalBest = quizBest('final');

  return (
    <>
      <p><a href="/#/learn">← All courses</a></p>
      <section className="card">
        <div className="meta">
          <span className="pill Proficient">{LEVEL_LABEL[course.level] || course.level}</span>
          <span className="pill">{course.static ? 'Hand-written sample course' : 'Designed by AI'}</span>
          <span>{lessonCount(course) + ' lessons · ' + course.modules.length + ' quizzes + final exam'}</span>
        </div>
        <h1>{course.title}</h1>
        <p>{course.summary}</p>
        <p className="small dim">{'For: ' + course.audience}</p>
        {course.disclaimer && <div className="notice warn">{course.disclaimer}</div>}
        <h3>You will be able to</h3>
        <ul>{course.outcomes.map((o, i) => <li key={i}>{o.replace(/^Learners will be able to /i, '')}</li>)}</ul>
        <div className="row">
          <b>{done + '% complete'}</b>
          <div style={{ flex: '1', minWidth: '140px' }}><ProgressBar value={done} /></div>
        </div>
        <div className="row">
          {next
            ? <a className="btn" href={'/#/lesson/' + id + '/' + next.id}>{prog.lessonsDone.length ? 'Continue: ' + next.title : 'Start learning'}</a>
            : <a className="btn" href={'/#/quiz/' + id + '/final'}>Take the final exam</a>}
        </div>
      </section>
      <section>
        {course.modules.map((m, mi) => {
          const best = quizBest(m.id);
          return (
            <article className="card module" key={m.id}>
              <h2>{'Module ' + (mi + 1) + ': ' + m.title}</h2>
              <p className="small dim">{m.summary}</p>
              <ul className="lessons">
                {m.lessons.map(l => (
                  <li key={l.id}>
                    <span className="tick" aria-hidden="true">{prog.lessonsDone.includes(l.id) ? '✓' : '○'}</span>
                    <a href={'/#/lesson/' + id + '/' + l.id}>{l.title}</a>
                    <span className="small dim">{' ' + l.minutes + ' min'}</span>
                  </li>
                ))}
              </ul>
              <div className="row">
                <a className="btn alt" href={'/#/quiz/' + id + '/' + m.id}>{best != null ? 'Retake quiz' : 'Take the module quiz'}</a>
                {best != null
                  ? <span className={bestPill(best)}>{'Best ' + best + '%' + (best >= 70 ? ' · passed' : ' · need 70%')}</span>
                  : <span className="small dim">Pass mark 70%</span>}
              </div>
            </article>
          );
        })}
      </section>
      <article className="card module">
        <h2>Final exam</h2>
        <p className="small dim">Covers every module. Fresh AI-written questions each time. You need 70%.</p>
        <div className="row">
          <a className="btn alt" href={'/#/quiz/' + id + '/final'}>{finalBest != null ? 'Retake final exam' : 'Take the final exam'}</a>
          {finalBest != null && <span className={bestPill(finalBest)}>{'Best ' + finalBest + '%'}</span>}
        </div>
      </article>
      <article className="card">
        <h2>Certificate</h2>
        {cert ? (
          <div>
            <p>{'You earned this certificate: ' + cert.grade + ', ' + cert.overallScore + '%.'}</p>
            <a className="btn" href={'/#/certificate/' + cert.id}>View and print my certificate</a>
          </div>
        ) : srv && srv.eligible ? (
          <Claim id={id} />
        ) : (
          <div>
            <p className="dim">Earned by passing every module quiz and the final exam (70% or more). The certificate is signed, so anyone can check it is genuine.</p>
            {missing && missing.length > 0 && <ul className="small">{missing.map((x, i) => <li key={i}>{x}</li>)}</ul>}
            {!srv && <p className="small dim">Connect to the internet to check your progress.</p>}
          </div>
        )}
      </article>
      <Sources sources={course.sources} via={course.research} />
    </>
  );
}
