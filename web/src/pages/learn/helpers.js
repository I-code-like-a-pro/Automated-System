// Shared logic for the courses area (ported from public/learn.js).
import { useEffect, useRef } from 'react';
import { api, db, isNetworkError } from '../../lib.js';

export const LEVEL_LABEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

export const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
export const learnerName = () => { const p = db.profile.get(); return (p && p.name) || db.cache.get('learnerName', '') || ''; };
export const errText = e => (isNetworkError(e) ? 'Could not reach the server. Check your connection and try again.' : e.message);

const cancelled = () => Object.assign(new Error('Cancelled'), { name: 'AbortError' });
const sleep = (ms, signal) => new Promise((resolve, reject) => {
  if (signal.aborted) { reject(cancelled()); return; }
  const stop = () => { clearTimeout(timer); reject(cancelled()); };
  const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, ms);
  signal.addEventListener('abort', stop, { once: true });
});

/* Start something the AI writes. The server answers at once (200 if it is ready, 202 with a job) and we check back every 2 seconds.
   A brief network hiccup while waiting does not lose the work. Aborting the signal (the person left the page) stops the polling;
   after an abort this throws, so callers check signal.aborted and do nothing. */
export async function runJob(method, url, body, onTick, signal) {
  const check = () => { if (signal.aborted) throw cancelled(); };
  check();
  const start = await api(method, url, body);
  check();
  if (!start.job) return start;
  const t0 = Date.now();
  let misses = 0;
  for (;;) {
    await sleep(2000, signal);
    let j;
    try { j = await api('GET', '/api/jobs/' + start.job); misses = 0; }
    catch (e) { check(); if (!isNetworkError(e) || ++misses > 8) throw e; if (onTick) onTick(Date.now() - t0, true); continue; }
    check();
    if (j.status === 'done') return j.result;
    if (j.status === 'error') throw Object.assign(new Error(j.error), { status: 502 });
    if (Date.now() - t0 > 240000) throw Object.assign(new Error('This is taking too long. Please try again.'), { status: 504 });
    if (onTick) onTick(Date.now() - t0, false);
  }
}

/* A ref holding an AbortController that is aborted when the component goes away. */
export function useAbort() {
  const ref = useRef(null);
  useEffect(() => { const controller = new AbortController(); ref.current = controller; return () => controller.abort(); }, []);
  return ref;
}

/* course data, kept for offline reading */
export async function loadCourse(id) {
  try { const r = await api('GET', '/api/courses/' + id); db.learn.putDoc(id, { course: r.course }); return r.course; }
  catch (e) { const local = db.learn.doc(id); if (local && local.course && isNetworkError(e)) return local.course; throw e; }
}

export async function syncProgress(course) {
  if (!navigator.onLine) return null;
  try {
    const p = await api('GET', '/api/courses/' + course.id + '/progress');
    Object.entries(p.quizzes).forEach(([mid, q]) => { if (q) db.learn.markQuiz(course.id, mid, q.score, q.evidenceId); });
    if (p.final) db.learn.markQuiz(course.id, 'final', p.final.score, p.final.evidenceId);
    if (p.certificate) { db.certs.put(p.certificate); const cur = db.learn.progress(course.id); db.learn.save(course.id, { ...cur, certId: p.certificate.id }); }
    return p;
  } catch { return null; }
}

export const lessonCount = c => c.modules.reduce((n, m) => n + m.lessons.length, 0);

export function percentDone(course) {
  const p = db.learn.progress(course.id), total = lessonCount(course) + course.modules.length + 1;
  const done = course.modules.reduce((n, m) => n + m.lessons.filter(l => p.lessonsDone.includes(l.id)).length, 0)
    + course.modules.filter(m => (p.quizzes[m.id] || {}).best >= 70).length + ((p.quizzes.final || {}).best >= 70 ? 1 : 0);
  return Math.round(done / total * 100);
}

export function firstOpenLesson(course) {
  const p = db.learn.progress(course.id);
  for (const m of course.modules) for (const l of m.lessons) if (!p.lessonsDone.includes(l.id)) return l;
  return null;
}

export async function copyText(text, label, toast) {
  try { await navigator.clipboard.writeText(text); toast((label || 'Text') + ' copied'); } catch { window.prompt('Copy this:', text); }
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
