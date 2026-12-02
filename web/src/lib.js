// Shared helpers. LocalDB, Skills, Verifier and Share are the same modules the original app uses (loaded in index.html).
export const Sk = window.Skills;
export const Verifier = window.Verifier;
export const Share = window.Share;
export const db = window.LocalDB.open();

export async function api(method, url, body) {
  const res = await fetch(url, { method, headers: { 'content-type': 'application/json', 'x-owner-key': db.meta.ownerKey() }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(json.error || 'Request failed (' + res.status + ')'); e.status = res.status; throw e; }
  return json;
}
export const isNetworkError = e => !e.status; // fetch() rejects without a status when there is no connection

export const fmtDate = iso => { try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); } catch { return iso; } };
export const pct = n => Math.max(0, Math.min(100, Math.round(n)));
export const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
export const stars = n => '●'.repeat(n) + '○'.repeat(3 - n);
export const TYPE_LABEL = { mcq: 'Debug it', scenario: 'Decisions', code: 'Write code', written: 'Write it up' };
export const classic = hash => '/classic.html' + hash; // screens that still live in the original app

export function runLocal(code, fn, tests) {
  return new Promise(resolve => {
    let worker;
    try { worker = new Worker('/runner.js'); } catch { resolve([{ ok: false, err: 'The test runner is not available.' }]); return; }
    let timer = null;
    const done = result => { clearTimeout(timer); worker.terminate(); resolve(result); };
    timer = setTimeout(() => done([{ ok: false, err: 'Took too long. Is there an endless loop?' }]), 2500);
    worker.onmessage = e => done(e.data);
    worker.onerror = e => done([{ ok: false, err: e.message || 'Error' }]);
    worker.postMessage({ code, fn, tests });
  });
}
