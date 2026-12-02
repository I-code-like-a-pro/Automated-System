// Syncing with the server's shared registry: restores evidence, certificates, the portfolio and AI-written tasks.
import { useEffect, useSyncExternalStore } from 'react';
import { api, db, isNetworkError, plural } from '../../lib.js';
import { useStore } from '../../store.jsx';

// The portfolio's sharing status only lives in memory: it comes from /api/mine and /api/publish.
let portfolio = null;
const listeners = new Set();
const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const getPortfolio = () => portfolio;
export function setPortfolio(next) { portfolio = next; listeners.forEach(fn => fn()); }
export const usePortfolio = () => useSyncExternalStore(subscribe, getPortfolio);

// AI-written tasks are kept as a stripped copy in LocalDB; the store merges them into the task list (call refresh() afterwards).
export function mergeGenerated(extra) {
  if (!extra || !extra.length) return;
  const gen = db.cache.get('gen', []) || [];
  extra.forEach(t => { if (!gen.some(g => g.id === t.id)) gen.unshift(t); });
  db.cache.set('gen', gen.slice(0, 40));
}

let running = null; // { key, promise }: one request per owner key at a time

export function syncFromServer({ toast, refresh }) {
  if (!navigator.onLine || !db.profile.get()) return Promise.resolve();
  const key = db.meta.ownerKey();
  if (running && running.key === key) return running.promise;
  const job = { key };
  running = job;
  job.promise = (async () => {
    try {
      const mine = await api('GET', '/api/mine');
      if (db.meta.ownerKey() !== key) return; // erased or restored while we were waiting
      let added = 0;
      mine.evidence.forEach(e => { if (db.evidence.put(e) !== 'kept') added++; });
      setPortfolio(mine.portfolio);
      mergeGenerated(mine.tasks);
      (mine.certificates || []).forEach(c => {
        db.certs.put(c);
        const cur = db.learn.progress(c.courseId);
        if (!cur.certId) db.learn.save(c.courseId, { ...cur, certId: c.id });
      });
      if (added) toast('Restored ' + plural(added, 'piece') + ' of evidence from the server');
      refresh();
    } catch { /* offline or no records yet */ } finally {
      if (running === job) running = null;
    }
  })();
  return job.promise;
}

// Restore a backup file: keep only records whose signature is genuine, then re-sync with the server.
export async function restoreFromFile(file, { toast, refresh }) {
  if (!file) { toast('Choose a backup file first'); return false; }
  try {
    const b = db.parseBackup(JSON.parse(await file.text()));
    const genuine = async (records, max) => {
      if (!records.length) return records;
      const res = await api('POST', '/api/verify', { records: records.slice(0, max) });
      const ok = new Set(res.results.filter(r => r.valid).map(r => r.id));
      return records.filter(r => ok.has(r.id));
    };
    const records = await genuine(b.evidence, 60);
    const certificates = await genuine(b.certificates || [], 20); // certificates are signed too
    const n = db.restore({ ownerKey: b.ownerKey, profile: b.profile, evidence: records, learn: b.learn, certificates });
    setPortfolio(null);
    await syncFromServer({ toast, refresh });
    toast('Restored ' + plural(n, 'piece') + ' of evidence');
    refresh();
    return true;
  } catch (e) {
    toast(isNetworkError(e) ? 'Restoring checks signatures online. Connect and try again.' : e.message);
    return false;
  }
}

// Call once near the top of the app (inside StoreProvider): syncs at startup, when a profile appears, and when back online.
export function useSync() {
  const { toast, refresh } = useStore();
  const hasProfile = Boolean(db.profile.get());
  useEffect(() => {
    if (!hasProfile) { setPortfolio(null); return undefined; }
    const sync = () => syncFromServer({ toast, refresh });
    sync();
    addEventListener('online', sync);
    return () => removeEventListener('online', sync);
  }, [hasProfile, toast, refresh]);
}
