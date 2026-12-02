// Module quizzes and the final exam.
import { useState } from 'react';
import { api, db } from '../../lib.js';
import { useStore } from '../../store.jsx';
import { Rubric } from '../../components.jsx';
import { errText, learnerName, runJob, useAbort } from './helpers.js';
import { Problem, Status, failed, ticker, useCourse, working } from './ui.jsx';

function Attempt({ att, cid, mid, onResult }) {
  const { refresh } = useStore();
  const [startedAt] = useState(() => Date.now());
  const [picks, setPicks] = useState(() => att.questions.map(() => null));
  const [texts, setTexts] = useState(() => att.questions.map(() => ''));
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const abort = useAbort();
  const setAt = (setter, i, value) => setter(list => list.map((v, n) => (n === i ? value : v)));

  const submit = async () => {
    const answers = att.questions.map((q, i) => (q.type === 'mcq' ? (picks[i] == null ? null : { choice: picks[i] }) : { text: texts[i] }));
    if (answers.some(a => a == null)) { setStatus(failed('Answer every multiple-choice question first.')); return; }
    if (att.questions.some((q, i) => q.type === 'written' && texts[i].trim().length < 10)) { setStatus(failed('Write an answer for each written question.')); return; }
    const { signal } = abort.current;
    setBusy(true);
    setStatus(working('Marking your answers...'));
    try {
      const res = await api('POST', '/api/assessments/' + att.id + '/submit', { answers, studentName: learnerName() || undefined, timeSpentSec: Math.round((Date.now() - startedAt) / 1000) });
      // saved even if the person has left the page: the attempt has been marked
      if (res.evidence) db.evidence.put(res.evidence);
      db.learn.markQuiz(cid, mid, res.score, res.evidence && res.evidence.id);
      refresh();
      if (!signal.aborted) onResult(res);
    } catch (e) {
      if (signal.aborted) return;
      setStatus(failed(errText(e) + (e.status === 503 ? ' Your answers are still here: press Submit again in a moment.' : '')));
      setBusy(false);
    }
  };

  return (
    <>
      <div className="notice info">{att.questions.length + ' questions. The written answers are marked by AI against a rubric. Pass mark: 70%.'}</div>
      {att.questions.map((q, i) => (
        <fieldset className="card quiz-q" key={i}>
          <legend className="small dim">{'Question ' + (i + 1) + ' of ' + att.questions.length + (q.type === 'written' ? ' · written (counts double)' : '')}</legend>
          <p><b>{q.question}</b></p>
          {q.type === 'mcq' ? q.options.map((o, k) => (
            <label className="opt" key={k}>
              <input type="radio" name={'q' + i} value={k} checked={picks[i] === k} onChange={() => setAt(setPicks, i, k)} />
              <span>{o}</span>
            </label>
          )) : (
            <div>
              <textarea aria-label="Your answer" style={{ minHeight: '110px' }} value={texts[i]} onChange={e => setAt(setTexts, i, e.target.value)} />
              <details>
                <summary>{'How this will be marked (aim for ' + q.minWords + '+ words)'}</summary>
                <ul>{q.rubric.map((r, n) => <li key={n}>{r.label}</li>)}</ul>
              </details>
            </div>
          )}
        </fieldset>
      ))}
      <div className="row"><button type="button" onClick={submit} disabled={busy}>Submit answers</button></div>
      <Status status={status} />
    </>
  );
}

function Result({ att, res, cid, onRetake }) {
  return (
    <>
      <section className="card">
        <div className="row" style={{ marginTop: 0 }}>
          <span className={'score ' + (res.passed ? 'pass' : 'fail')}>{res.score + '%'}</span>
          <div><b>{res.passed ? 'Passed' : 'Not yet'}</b><div className="small dim">{'Pass mark ' + res.passMark + '%'}</div></div>
        </div>
        {res.evidence && <div className="notice good">Signed evidence issued. <a href={'/verify/' + res.evidence.id}>View it</a></div>}
        {res.note && <div className="notice info">{res.note}</div>}
        {!res.passed && <div className="notice info">Read the feedback below, review the lessons, then try again. You will get new questions.</div>}
        {res.eligible && <div className="notice good"><b>You have passed everything. </b><a href={'/#/course/' + cid}>Claim your certificate</a></div>}
        {!res.eligible && res.passed && res.missing && res.missing.length > 0 && <div className="notice info">{'Still to do: ' + res.missing.join('; ') + '.'}</div>}
        <div className="row">
          <a className="btn" href={'/#/course/' + cid}>Back to the course</a>
          <button className="alt" type="button" onClick={onRetake}>Retake with new questions</button>
        </div>
      </section>
      {res.results.map((r, i) => {
        const q = att.questions[i], full = r.score >= 0.999;
        return (
          <article className={'card ' + (full ? 'right' : 'wrong')} key={i}>
            <div className="small dim">{'Question ' + (i + 1) + ' · ' + Math.round(r.score * 100) + '%'}</div>
            <p><b>{q.question}</b></p>
            {r.type === 'mcq' && <p className="small">{'You chose: ' + q.options[r.chosen] + (full ? '' : '  |  Best answer: ' + q.options[r.correct])}</p>}
            <p className="small">{r.feedback}</p>
            {r.rubric && <Rubric rubric={r.rubric} />}
          </article>
        );
      })}
    </>
  );
}

/* one go at the quiz: start, answer, see the result. "Retake" mounts a fresh round. */
function QuizRound({ course, mod, cid, mid, onRetake }) {
  const isFinal = mid === 'final';
  const [best] = useState(() => (db.learn.progress(cid).quizzes[mid] || {}).best);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [att, setAtt] = useState(null);
  const [res, setRes] = useState(null);
  const abort = useAbort();

  const start = async () => {
    if (!navigator.onLine) { setStatus(failed('Quizzes are written fresh by the AI, so they need a connection.')); return; }
    const { signal } = abort.current;
    setBusy(true);
    setStatus(working('Writing your questions... (usually under a minute)'));
    try {
      const r = await runJob('POST', '/api/courses/' + cid + '/assessments', { moduleId: mid }, ticker(setStatus, 'Writing your questions...'), signal);
      setStatus(null);
      setAtt(r.attempt);
    } catch (e) {
      if (signal.aborted) return;
      setStatus(failed(errText(e)));
      setBusy(false);
    }
  };

  let intro;
  if (course.static) intro = isFinal ? 'The final exam covers every module. Questions are drawn from a fixed bank and shuffled each time.' : 'A short quiz on this module, drawn from a fixed question bank and shuffled each time. Pass with 70% to earn signed evidence.';
  else intro = isFinal ? 'The final exam covers every module. The questions are written fresh by AI each time, so retakes are different.' : 'A short quiz on this module with fresh AI-written questions. Pass with 70% to earn signed evidence.';

  return (
    <>
      <p><a href={'/#/course/' + cid}>{'← ' + course.title}</a></p>
      <h1>{isFinal ? 'Final exam' : 'Quiz: ' + mod.title}</h1>
      {best != null && <p className="dim">{'Your best score so far: ' + best + '%'}</p>}
      <div className="card">
        <p>{intro}</p>
        <div className="row">
          <button type="button" onClick={start} disabled={busy}>{'Start ' + (isFinal ? 'the final exam' : 'the quiz')}</button>
          <a className="btn alt" href={'/#/course/' + cid}>Back</a>
        </div>
        {!att && <Status status={status} />}
      </div>
      <div>
        {att && !res && <Attempt att={att} cid={cid} mid={mid} onResult={r => { setRes(r); window.scrollTo(0, 0); }} />}
        {res && <Result att={att} res={res} cid={cid} onRetake={onRetake} />}
      </div>
    </>
  );
}

export default function Quiz({ cid, mid }) {
  const loaded = useCourse(cid);
  const [round, setRound] = useState(0);
  if (!loaded) return <p className="loading">Opening the quiz...</p>;
  if (loaded.error) return <Problem title="Course not found" text={loaded.error} />;
  const mod = loaded.course.modules.find(m => m.id === mid);
  if (!mod && mid !== 'final') return <Problem title="Quiz not found" href={'/#/course/' + cid} link="Back to the course" />;
  const retake = () => { setRound(n => n + 1); window.scrollTo(0, 0); };
  return <QuizRound key={round} course={loaded.course} mod={mod} cid={cid} mid={mid} onRetake={retake} />;
}
