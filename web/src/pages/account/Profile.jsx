import { useEffect, useRef, useState } from 'react';
import { api, db, fmtDate, isNetworkError, plural } from '../../lib.js';
import { useStore } from '../../store.jsx';
import { StorageWarning, download } from './shared.jsx';
import { restoreFromFile, setPortfolio } from './sync.js';

function DetailsForm() {
  const { toast, refresh } = useStore();
  const [form, setForm] = useState(() => { const p = db.profile.get() || {}; return { name: p.name || '', major: p.major || '', year: p.year || '', coursework: p.coursework || '' }; });
  const field = (name, id) => ({ id, value: form[name], onChange: e => { const value = e.target.value; setForm(f => ({ ...f, [name]: value })); } });
  const submit = e => {
    e.preventDefault();
    const saved = db.profile.set({ name: (form.name || 'Student').trim().slice(0, 80), major: form.major.trim().slice(0, 100), year: form.year.trim().slice(0, 10), coursework: form.coursework.slice(0, 4000) });
    toast(saved ? 'Saved on this device' : db.lastError || 'Could not save on this device');
    refresh();
  };
  return (
    <form className="card" onSubmit={submit}>
      <h2>Your details</h2>
      <p className="small dim">Saved only in this browser.</p>
      <label htmlFor="p-name">Name</label><input type="text" maxLength={80} {...field('name', 'p-name')} />
      <div className="grid two">
        <div><label htmlFor="p-major">Degree or major</label><input type="text" maxLength={100} {...field('major', 'p-major')} /></div>
        <div><label htmlFor="p-year">Graduation year</label><input type="text" maxLength={10} {...field('year', 'p-year')} /></div>
      </div>
      <label htmlFor="p-course">What you have studied and built</label><textarea maxLength={4000} {...field('coursework', 'p-course')} />
      <div className="row"><button type="submit">Save changes</button></div>
    </form>
  );
}

function CohortCard() {
  const { toast } = useStore();
  const [membership, setMembership] = useState(undefined); // undefined while loading, null when not known
  const [code, setCode] = useState('');
  const touched = useRef(false); // a join or leave beats a slow first load

  useEffect(() => {
    let live = true;
    const show = c => { if (live && !touched.current) setMembership(c); };
    api('GET', '/api/cohort/mine').then(show, () => show(null));
    return () => { live = false; };
  }, []);

  const join = async () => {
    try { const r = await api('POST', '/api/cohort/join', { code }); touched.current = true; setMembership(r); toast('Joined class ' + r.code); }
    catch (e) { toast(isNetworkError(e) ? 'Joining needs a connection.' : e.message); }
  };
  const leave = async () => {
    try { await api('POST', '/api/cohort/leave'); touched.current = true; setMembership(null); toast('You left the class'); }
    catch (e) { toast(e.message); }
  };
  const member = membership && membership.code ? membership : null;

  return (
    <div className="card">
      <h2>University class (optional)</h2>
      <p className="small dim">If your university gave you a class code, join to help them see where the whole class needs more support. Only anonymous class averages are shared, and only once at least 5 students have joined.</p>
      {membership !== undefined && (
        <div>
          {member
            ? <p>You are in class <b>{member.code}</b> ({plural(member.size, 'student')}). Your university only ever sees class averages.</p>
            : <p className="dim">Not in a class. Joining is optional.</p>}
          <div className="row">
            <input type="text" id="cohort-code" placeholder="e.g. UNI-CS-2026" maxLength={32} aria-label="Class code" style={{ maxWidth: 260 }} value={code} onChange={e => setCode(e.target.value)} />
            <button type="button" onClick={join}>Join</button>
            {member && <button type="button" className="alt" onClick={leave}>Leave</button>}
            {member && <a className="btn alt" href={'#/cohort/' + member.code}>View class dashboard</a>}
          </div>
        </div>
      )}
    </div>
  );
}

export function Profile() {
  const { toast, refresh } = useStore();
  const [restored, setRestored] = useState(0); // remounts the form and class card after a restore
  const file = useRef(null);
  const lastBackup = db.meta.get().lastBackup;

  const backup = () => {
    download('skillbridge-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(db.export(), null, 2));
    db.meta.markBackup();
    toast('Backup downloaded. Keep it somewhere safe.');
    refresh();
  };
  const restore = async () => { if (await restoreFromFile(file.current.files[0], { toast, refresh })) setRestored(n => n + 1); };
  const erase = async () => {
    if (!window.confirm('Erase everything on this device and delete your evidence and portfolio on the server? This cannot be undone.')) return;
    try { if (navigator.onLine) await api('DELETE', '/api/mine'); }
    catch { if (!window.confirm('The server could not be reached, so your shared evidence would remain there. Erase this device anyway?')) return; }
    db.wipe();
    setPortfolio(null);
    toast('Everything was erased');
    location.hash = '#/';
    refresh();
  };

  return (
    <>
      <h1>Profile</h1>
      <StorageWarning />
      <DetailsForm key={'details-' + restored} />
      <div className="card">
        <h2>Backup and restore</h2>
        <p className="dim">Your data lives in this browser. A backup file holds your profile, evidence and private key, so you can move to a new device or recover after clearing your browser. {lastBackup ? 'Last backup: ' + fmtDate(lastBackup) + '.' : 'You have not made a backup yet.'}</p>
        <div className="row"><button type="button" onClick={backup}>Download backup</button></div>
        <div className="row">
          <input type="file" ref={file} accept=".json,application/json" className="noprint" aria-label="Choose a backup file" />
          <button type="button" className="alt" onClick={restore}>Restore from backup</button>
        </div>
        <p className="small dim">Keep backups private: they include the key that links you to your shared evidence. Restoring checks every signature, so edited records are rejected.</p>
      </div>
      <CohortCard key={'cohort-' + restored} />
      <div className="card">
        <h2>Where your data lives</h2>
        <ul className="small">
          <li><b>This browser (localStorage): </b>profile, coursework, drafts, offline queue and your copy of your evidence. About {(db.usageBytes() / 1024).toFixed(1)} KB.</li>
          <li><b>The server: </b>only your signed evidence and, if you made it public, your portfolio. They are tied to a random key, never to an email or account.</li>
        </ul>
        <div className="row"><button type="button" className="danger" onClick={erase}>Erase my data</button></div>
      </div>
    </>
  );
}
