import { useEffect, useState } from 'react';
import { classic } from './lib.js';
import { useStore } from './store.jsx';
import Skills from './pages/Skills.jsx';
import Tasks from './pages/Tasks.jsx';
import Task from './pages/Task.jsx';
import Verify from './pages/Verify.jsx';

const NAV = [
  ['/#/skills', 'Skill map', 'skills', 'Your skills, proven and suggested'],
  ['/#/tasks', 'Practice tasks', 'tasks', 'Workplace exercises with instant marking'],
  ['/verify', 'Verify a credential', 'verify', 'For employers and universities'],
  [classic('#/'), 'Simulations', 'sim', 'Spend a workday at a company'],
  [classic('#/learn'), 'Courses', 'learn', 'Lessons and certificates on any subject'],
  [classic('#/jobs'), 'Job match', 'jobs', 'Check a job ad against your skills'],
  [classic('#/portfolio'), 'Portfolio', 'portfolio', 'Share your signed evidence'],
  [classic('#/profile'), 'Profile and backup', 'profile', 'Your data stays on this device'],
];

function useLocation() {
  const read = () => ({ path: location.pathname, hash: location.hash });
  const [where, setWhere] = useState(read);
  useEffect(() => {
    const change = () => { setWhere(read()); window.scrollTo(0, 0); };
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);
  return where;
}

function match({ path, hash }) {
  let m;
  if ((m = /^\/verify(?:\/([\w-]+))?$/.exec(path))) return { page: 'verify', id: m[1] || '' };
  if (path.startsWith('/p/')) return { page: 'classic', to: classic('') + '#/portfolio' };
  if (hash === '' || hash === '#/' || hash === '#/skills') return { page: 'skills' };
  if (hash === '#/demo') return { page: 'skills', demo: true };
  if (hash === '#/tasks') return { page: 'tasks' };
  if ((m = /^#\/task\/([\w-]+)$/.exec(hash))) return { page: 'task', id: m[1] };
  if (hash === '#/verify') return { page: 'verify', id: '' };
  return { page: 'classic', to: classic(hash) };
}

function useTheme() {
  useEffect(() => { try { const t = localStorage.getItem('sb:theme'); if (t) document.documentElement.dataset.theme = t; } catch { /* follow the system */ } }, []);
  return () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('sb:theme', root.dataset.theme); } catch { /* ignore */ }
  };
}

export default function App() {
  const where = useLocation();
  const route = match(where);
  const { ready, tasks } = useStore();
  const [menu, setMenu] = useState(false);
  const toggleTheme = useTheme();

  useEffect(() => { if (route.page === 'classic') location.replace(route.to); }, [route.page, route.to]);

  // links to "/#/..." from a /verify page need a full path change; React reads the new location on load
  let page = <p className="loading">Loading SkillBridge...</p>;
  if (route.page !== 'classic' && (ready || tasks.length)) {
    if (route.page === 'skills') page = <Skills startDemo={route.demo} />;
    if (route.page === 'tasks') page = <Tasks />;
    if (route.page === 'task') page = <Task key={route.id} id={route.id} />;
    if (route.page === 'verify') page = <Verify key={route.id} id={route.id} />;
  }

  return (
    <>
      <a className="skip" href={where.hash || '#/'}>Skip to content</a>
      <header className="top">
        <div className="top-in">
          <button className="icon" type="button" aria-label="Open menu" onClick={() => setMenu(true)}>☰</button>
          <a className="logo" href="/#/skills" aria-label="SkillBridge home">skillbridge</a>
          <span className="spacer" />
          <button className="icon" type="button" aria-label="Switch light or dark" onClick={toggleTheme}>◐</button>
        </div>
      </header>
      {menu && (
        <div className="drawer sim">
          <nav className="dpanel" aria-label="Main menu">
            <div className="row">
              <span className="logo" style={{ padding: 0 }}>skillbridge</span><span className="sp" />
              <button className="icon" type="button" aria-label="Close menu" onClick={() => setMenu(false)}>✕</button>
            </div>
            {NAV.map(([href, label, key, sub]) => (
              <a key={key} className={'item' + (key === route.page ? ' on' : '')} href={href} onClick={() => setMenu(false)}>
                <span><b>{label}</b><small className="muted">{sub}</small></span>
              </a>
            ))}
          </nav>
          <div className="dscrim" onClick={() => setMenu(false)} />
        </div>
      )}
      <main id="app">{page}</main>
      <footer className="foot">
        <p>SkillBridge certificates and evidence are signed, so anyone can check they are genuine and unaltered. They do not prove who did the work or that it was done unaided, and they are not accredited qualifications.</p>
      </footer>
    </>
  );
}
