import { useEffect, useState } from 'react';
import { useStore } from './store.jsx';
import Skills from './pages/Skills.jsx';
import Tasks from './pages/Tasks.jsx';
import Task from './pages/Task.jsx';
import Verify from './pages/Verify.jsx';
import { matchSim } from './pages/sim/index.jsx';
import { matchLearn } from './pages/learn/index.jsx';
import { matchAccount, useSync } from './pages/account/index.jsx';

const NAV = [
  ['/#/', 'Simulations', 'sim', 'Spend a workday at a company'],
  ['/#/learn', 'Courses', 'learn', 'Lessons and certificates on any subject'],
  ['/#/tasks', 'Practice tasks', 'tasks', 'Workplace exercises with instant marking'],
  ['/#/jobs', 'Job match', 'jobs', 'Check a job ad against your skills'],
  ['/#/skills', 'Skill map', 'skills', 'Your skills, proven and suggested'],
  ['/#/portfolio', 'Portfolio', 'portfolio', 'Share your signed evidence'],
  ['/verify', 'Verify a credential', 'verify', 'For employers and universities'],
  ['/#/profile', 'Profile and backup', 'profile', 'Your data stays on this device'],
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

// Which screen to show, and which menu entry it belongs to.
function route(where) {
  const { path, hash } = where;
  let m;
  if ((m = /^\/verify(?:\/([\w-]+))?$/.exec(path))) return { nav: 'verify', verify: m[1] || '' };
  const account = matchAccount(where);
  if (account) return { nav: /^#\/(jobs|pack)$/.test(hash) ? 'jobs' : path.startsWith('/p/') || hash === '#/portfolio' ? 'portfolio' : hash === '#/profile' ? 'profile' : 'cohort', element: account };
  const sim = matchSim(hash);
  if (sim) return { nav: 'sim', element: sim };
  const learn = matchLearn(hash);
  if (learn) return { nav: 'learn', element: learn };
  if (hash === '#/verify') return { nav: 'verify', verify: '' };
  if (hash === '#/demo') return { nav: 'skills', demo: true };
  if (hash === '#/tasks') return { nav: 'tasks', tasks: true };
  if ((m = /^#\/task\/([\w-]+)$/.exec(hash))) return { nav: 'tasks', task: m[1] };
  return { nav: 'skills', skills: true };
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
  const current = route(where);
  const { ready, tasks } = useStore();
  const [menu, setMenu] = useState(false);
  const toggleTheme = useTheme();
  useSync();

  let page = <p className="loading">Loading SkillBridge...</p>;
  if (ready || tasks.length) {
    if (current.element) page = current.element;
    else if (current.verify !== undefined) page = <Verify key={current.verify} id={current.verify} />;
    else if (current.tasks) page = <Tasks />;
    else if (current.task) page = <Task key={current.task} id={current.task} />;
    else page = <Skills startDemo={current.demo} />;
  }

  return (
    <>
      <a className="skip" href={where.hash || '#/'}>Skip to content</a>
      <header className="top">
        <div className="top-in">
          <button className="icon" type="button" aria-label="Open menu" onClick={() => setMenu(true)}>☰</button>
          <a className="logo" href="/#/" aria-label="SkillBridge home">skillbridge</a>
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
              <a key={key} className={'item' + (key === current.nav ? ' on' : '')} href={href} aria-current={key === current.nav ? 'page' : undefined} onClick={() => setMenu(false)}>
                <span><b>{label}</b><small className="muted">{sub}</small></span>
              </a>
            ))}
          </nav>
          <div className="dscrim" onClick={() => setMenu(false)} />
        </div>
      )}
      <main id="app">{page}</main>
      <footer className="foot">
        <p>SkillBridge certificates and evidence are signed, so anyone can check they are genuine and unaltered. They do not prove who did the work or that it was done unaided, and they are not accredited qualifications. Your profile and progress stay in this browser; only signed evidence, simulation and certificate records, and an optional public portfolio are kept on the server.</p>
      </footer>
    </>
  );
}
