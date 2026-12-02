import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Sk, api, db, isNetworkError } from './lib.js';

const Store = createContext(null);
export const useStore = () => useContext(Store);

export function StoreProvider({ children }) {
  const [data, setData] = useState(() => ({ tasks: db.cache.get('tasks', []), roles: db.cache.get('roles', null), health: db.cache.get('health', { ai: false }), keys: db.cache.get('keys', null) }));
  const [ready, setReady] = useState(false);
  const [, setVersion] = useState(0);
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);
  const refresh = useCallback(() => setVersion(v => v + 1), []); // call after writing to LocalDB

  const toast = useCallback(message => {
    const id = ++nextId.current;
    setToasts(list => [...list, { id, message }]);
    setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), 5000);
  }, []);

  const flushing = useRef(false);
  const flushQueue = useCallback(async () => {
    const queue = db.queue.list();
    if (flushing.current || !queue.length || !navigator.onLine) return;
    flushing.current = true;
    const rest = [];
    for (const item of queue) {
      try {
        const res = await api('POST', '/api/submit', item);
        if (res.evidence) db.evidence.put(res.evidence);
        toast('Synced a saved answer: ' + res.score + '%');
      } catch (e) {
        if (isNetworkError(e) || e.status >= 500 || e.status === 429) rest.push(item);
        else toast('A saved answer could not be submitted: ' + e.message);
      }
    }
    db.queue.setAll(rest);
    flushing.current = false;
    refresh();
  }, [refresh, toast]);

  useEffect(() => {
    const load = async (url, key) => {
      try { const value = await api('GET', url); db.cache.set(key, value); setData(d => ({ ...d, [key]: value })); } catch { /* offline: keep the cached copy */ }
    };
    Promise.all([load('/api/roles', 'roles'), load('/api/tasks', 'tasks'), load('/api/health', 'health'), load('/api/keys', 'keys')]).then(() => setReady(true));
    flushQueue();
    addEventListener('online', flushQueue);
    return () => removeEventListener('online', flushQueue);
  }, [flushQueue]);

  // AI-written tasks are kept as a stripped copy in LocalDB and merged into the task list
  const generated = db.cache.get('gen', []) || [];
  const tasks = data.tasks.filter(t => !t.generated).concat(generated);

  return (
    <Store.Provider value={{ ...data, tasks, ready, refresh, toast }}>
      {children}
      <div id="toasts" role="status" aria-live="polite">{toasts.map(t => <div className="toast" key={t.id}>{t.message}</div>)}</div>
    </Store.Provider>
  );
}

// The person's chosen role, evidence and skill levels, worked out from LocalDB on each render.
export function useProgress() {
  const { tasks, roles } = useStore();
  const profile = db.profile.get();
  const roleId = profile && roles && roles[profile.role] ? profile.role : 'software-engineer';
  const role = { id: roleId, ...((roles && roles[roleId]) || { title: 'Junior Software Engineer', skills: [], targetLevel: 70 }) };
  const list = tasks.filter(t => t.role === role.id);
  const evidence = db.evidence.list();
  const levels = Sk.levelsFromEvidence(evidence, list, role.skills);
  return {
    profile, role, list, evidence, levels,
    best: db.evidence.bestByTask(),
    claimed: Sk.claimedFromCoursework((profile || {}).coursework, role.skills),
    recommended: Sk.recommend(levels, list, evidence, role.targetLevel, 4),
  };
}
