// Constants and non-visual helpers for the work simulations. The server holds every score and answer key.
import { useEffect, useRef, useState } from 'react';
import { api, db, isNetworkError } from '../../lib.js';

const COLORS = ['#0B1E4D', '#5B2BC4', '#0B6E5B', '#B4326E', '#A65A00', '#0056D2'];
export const DAY_PLAN = [
  ['9:00 AM', 'Clock in', 'Your arrival is logged as early, on time or late.'],
  ['9:30 AM', 'Team chat', 'Messages from your manager and teammates arrive.'],
  ['10:00 AM', 'Main task', 'Do the work, then paste it or attach a screenshot or PDF for review.'],
  ['11:30 AM', 'Urgent decision', 'Two things need you at once. Pick one and say why.'],
  ['2:30 PM', 'Afternoon check-in', 'A short question tests your thinking.'],
  ['5:00 PM', 'Clock out', 'Your day report counts toward your certificate.'],
];
export const SUGGESTIONS = ['Data analyst', 'Marketing associate', 'Customer support agent', 'Accountant', 'UI/UX designer', 'Nurse', 'Primary school teacher', 'Electrician apprentice'];
export const SHIFT_LENGTHS = [[1, '1 day', 'About 12 minutes'], [2, '2 days', 'About 25 minutes in total'], [3, '3 days', 'About 40 minutes in total']];
export const STATUS_LABEL = { early: 'Early', on: 'On time', late: 'Late' };

export const colorOf = s => COLORS[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
export const initials = s => String(s).split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
export const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const fmtMin = m => { const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0'); return ((h + 11) % 12 + 1) + ':' + mm + ' ' + (h >= 12 ? 'PM' : 'AM'); };
export const pad = x => String(x).padStart(2, '0');
export const learnerName = () => { const p = db.profile.get(); return (p && p.name) || db.cache.get('learnerName', '') || ''; };
export const errText = e => (isNetworkError(e) ? 'Could not reach the server. Check your connection and try again.' : e.message);

export const CANCEL = { cancelled: true };
export const sleep = ms => new Promise(r => setTimeout(r, ms));

/* start something the AI writes: the server answers at once (200 if ready, 202 with a job) and we check back every 2 seconds, so no
   connection is held open for a minute. A brief network hiccup while waiting does not lose the work.
   `alive()` returning false (the person left the screen) stops the polling and throws CANCEL. */
export async function runJob(method, url, body, onTick, alive = () => true) {
  const check = () => { if (!alive()) throw CANCEL; };
  const start = await api(method, url, body);
  check();
  if (!start.job) return start;
  const t0 = Date.now(); let misses = 0;
  for (;;) {
    await sleep(2000);
    check();
    let j;
    try { j = await api('GET', '/api/jobs/' + start.job); misses = 0; } catch (e) { check(); if (!isNetworkError(e) || ++misses > 8) throw e; if (onTick) onTick(Date.now() - t0, true); continue; }
    check();
    if (j.status === 'done') return j.result;
    if (j.status === 'error') throw Object.assign(new Error(j.error), { status: 502 });
    if (Date.now() - t0 > 240000) throw Object.assign(new Error('This is taking too long. Please try again.'), { status: 504 });
    if (onTick) onTick(Date.now() - t0, false);
  }
}

export const tickText = (label, ms, slow) => (slow ? 'Connection is slow, still trying... ' : label + ' ') + Math.round(ms / 1000) + 's (usually under a minute)';

// Returns a function that says whether the component is still on screen (safe under StrictMode's double effects).
export function useAlive() {
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [alive] = useState(() => () => mounted.current);
  return alive;
}

// Loads once per mount (routes are keyed, so a new route is a new mount). The result is ignored if the person has left.
export function useLoad(load) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    const alive = () => live;
    load(alive).then(
      data => { if (live && data !== undefined) setState({ data }); },
      error => { if (live && error !== CANCEL) setState({ error }); },
    );
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

export async function copyText(text, label, toast) {
  try { await navigator.clipboard.writeText(text); toast((label || 'Text') + ' copied'); } catch { window.prompt('Copy this:', text); }
}
export function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
