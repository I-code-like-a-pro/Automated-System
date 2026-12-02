// A run outside the workday itself: resume, clock in, day summary and issuing the certificate.
import { useEffect, useState } from 'react';
import { api, db } from '../../lib.js';
import { Chip, Icon, Loading, OrgTile, Problem, StatusBox, Wrap } from './parts.jsx';
import { CANCEL, STATUS_LABEL, errText, learnerName, pad, runJob, tickText, useAlive, useLoad } from './util.js';

/* ---------------------------------------------------------------- resume: send the learner to wherever they left off */
export function SimResume({ rid }) {
  const { error } = useLoad(async alive => {
    const r = (await api('GET', '/api/runs/' + rid)).run;
    if (!alive()) return;
    if (r.certificateId) { location.replace('/#/certificate/' + r.certificateId); return; }
    const open = r.days.find(d => !d.completed);
    if (!open) location.replace('/#/run/' + rid + '/certificate');
    else location.replace('/#/run/' + rid + '/day/' + open.n + (open.clockedIn ? '/work' : ''));
  });
  if (error) return <Problem title="Simulation not found" error={error} href="/#/" link="Back to simulations" />;
  return <Loading>Opening your simulation...</Loading>;
}

/* ---------------------------------------------------------------- clock in */
function BigClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  return <div className="bigtime">{String(now.getHours() % 12 || 12) + ':' + pad(now.getMinutes())}<span>{now.getHours() >= 12 ? 'PM' : 'AM'}</span></div>;
}

function ClockInCard({ rid, n, run, onRetry }) {
  const alive = useAlive();
  const [time, setTime] = useState(() => {
    const now = new Date(), rounded = now.getHours() * 60 + now.getMinutes() - (now.getMinutes() % 5);
    const saved = db.cache.get('shift:' + rid, null), start = n === 1 || saved == null ? rounded : saved;
    return pad(Math.floor(start / 60)) + ':' + pad(start % 60);
  });
  const [prep, setPrep] = useState('busy'); // busy | ready | failed
  const [status, setStatus] = useState({ text: 'Setting up your office...' });
  const [sending, setSending] = useState(false);
  const [state, setState] = useState(null); // the clock-in result

  // make sure the day's script exists (written the first time anyone needs it)
  useEffect(() => {
    let live = true;
    setPrep('busy'); setStatus({ text: 'Setting up your office...' });
    runJob('POST', '/api/runs/' + rid + '/days/' + n + '/prepare', null, (ms, slow) => setStatus({ text: tickText('Setting up your office...', ms, slow) }), () => live).then(
      () => { if (live) { setStatus(null); setPrep('ready'); } },
      e => { if (live && e !== CANCEL) { setStatus({ bad: true, text: errText(e) }); setPrep('failed'); } },
    );
    return () => { live = false; };
  }, [rid, n]);

  const clockIn = async () => {
    if (prep === 'failed') { onRetry(); return; }
    const [hh, mm] = time.split(':').map(Number);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) { setStatus({ bad: true, text: 'Choose your shift start time.' }); return; }
    setSending(true);
    try {
      const r = await api('POST', '/api/runs/' + rid + '/days/' + n + '/clockin', { startMin: hh * 60 + mm, tzOffset: new Date().getTimezoneOffset() });
      db.cache.set('shift:' + rid, hh * 60 + mm);
      if (alive()) { setState(r.state); setStatus(null); }
    } catch (e) { if (alive()) { setStatus({ bad: true, text: errText(e) }); setSending(false); } }
  };

  const late = state && state.status === 'late';
  return (
    <Wrap>
      <div className="center" style={{ padding: '8px 0 24px' }}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: '12px' }}><Chip cls="blue">{'Day ' + n + ' of ' + run.daysTotal}</Chip><span className="small muted">{run.title}</span></div>
        <div className="card shiftcard">
          <div className="row" style={{ justifyContent: 'center', gap: '10px' }}><OrgTile name={run.company} big /><b>{run.company}</b></div>
          <p className="small muted" style={{ marginTop: '8px' }}>{'Day ' + n + ': ' + (run.days[n - 1].theme || '')}</p>
          <p className="small muted" style={{ marginTop: '10px' }}>Current time</p>
          <BigClock />
          <div className="field" style={{ textAlign: 'left' }}>
            <label>Your shift starts at</label>
            <input type="time" value={time} onChange={e => setTime(e.target.value)} aria-label="When your shift starts" />
          </div>
          <p className="xs muted" style={{ marginTop: '8px' }}>Clock in on time or early to score full punctuality. It is measured against this start time and your device clock.</p>
          {!state && (
            <button className="btn pri block" type="button" style={{ marginTop: '16px' }} disabled={prep === 'busy' || sending} onClick={clockIn}>{prep === 'failed' ? 'Try again' : 'Clock in'}</button>
          )}
          <StatusBox status={status} />
          <div>
            {state && (
              <>
                <div className={'status ' + (late ? 'warn' : 'ok')}>
                  <Icon paths={late ? ['c:12,12,9', 'M12 8v5m0 3.5v.01'] : ['M5 12.5l4.5 4.5L19 7.5']} size={22} />
                  <div>
                    <b>{state.status === 'early' ? 'You clocked in ' + Math.abs(state.delta) + ' minutes early' : state.status === 'on' ? 'You clocked in on time' : 'You are ' + state.delta + ' minutes late'}</b>
                    <span>{late ? run.company + ' noticed. This is logged on your certificate.' : 'Great start. This is logged on your certificate.'}</span>
                  </div>
                </div>
                <a className="btn pri block" href={'/#/run/' + rid + '/day/' + n + '/work'} style={{ marginTop: '16px' }}>Enter the office</a>
              </>
            )}
          </div>
        </div>
      </div>
    </Wrap>
  );
}

function ClockInLoader({ rid, n, onRetry }) {
  const { loading, data: run, error } = useLoad(async alive => {
    const r = (await api('GET', '/api/runs/' + rid)).run;
    if (!alive()) return undefined;
    if (n > r.daysTotal) { location.replace('/#/run/' + rid); return undefined; }
    if (r.days[n - 1].clockedIn) { location.replace('/#/run/' + rid + '/day/' + n + (r.days[n - 1].completed ? '/summary' : '/work')); return undefined; }
    return r;
  });
  if (error) return <Problem title="Simulation not found" error={error} href="/#/" link="Back to simulations" />;
  if (loading) return <Loading>Opening your office...</Loading>;
  return <ClockInCard rid={rid} n={n} run={run} onRetry={onRetry} />;
}

export function SimClockIn({ rid, n }) {
  const [attempt, setAttempt] = useState(0); // "Try again" reloads the whole screen
  return <ClockInLoader key={attempt} rid={rid} n={n} onRetry={() => setAttempt(a => a + 1)} />;
}

/* ---------------------------------------------------------------- day summary */
export function SimSummary({ rid, n }) {
  const { loading, data: r, error } = useLoad(async () => (await api('POST', '/api/runs/' + rid + '/days/' + n + '/clockout')).summary);
  if (loading) return <Loading>Saving your day report...</Loading>;
  if (error) return <Problem title="Not finished yet" error={error} href={'/#/run/' + rid} link="Back to work" button />;
  const m = r.manager;
  const rows = [
    ['Clocked in', <span>{r.clockIn + ' '}<Chip cls={r.status === 'late' ? 'warn' : 'ok'}>{STATUS_LABEL[r.status]}</Chip></span>],
    ['Clocked out', '5:00 PM'], ['Task', r.task + '%' + (r.improved ? ' (after feedback)' : '')],
    ['Urgent decision', r.decision >= 80 ? 'Strong call' : 'Could be better'], ['Afternoon check-in', r.quiz ? 'Correct' : 'Missed'], ['Teamwork reply', r.reply >= 80 ? 'Clear and constructive' : 'Needs work'],
  ];
  return (
    <Wrap>
      <div className="center" style={{ padding: '8px 0 24px' }}>
        <Chip cls="ok">{'Day ' + n + ' complete'}</Chip>
        <h1 style={{ margin: '10px 0 4px' }}>Good work today</h1>
        <p className="muted">{r.theme}</p>
        <div className="card" style={{ marginTop: '18px' }}>
          <div className="kv">{rows.map(x => <div key={x[0]}><span className="k">{x[0]}</span><span className="v">{x[1]}</span></div>)}</div>
        </div>
        <div className="msg" style={{ marginTop: '18px' }}>
          <div className="av" style={{ background: m.color }}>{m.ini}</div>
          <div className="mb"><div className="mh"><b>{m.name}</b><span className="r">{m.role}</span></div><div className="txt">{r.note}</div></div>
        </div>
        <a className="btn pri block" style={{ marginTop: '22px' }} href={'/#/run/' + rid + (r.last ? '/certificate' : '/day/' + (n + 1))}>{r.last ? 'Get your certificate' : 'Start Day ' + (n + 1)}</a>
        {!r.last && <p className="xs muted" style={{ textAlign: 'center', marginTop: '8px' }}>{'Come back when you are ready for Day ' + (n + 1) + '. You choose your shift start time.'}</p>}
      </div>
    </Wrap>
  );
}

/* ---------------------------------------------------------------- issuing the certificate */
const pending = new Map(); // one request at a time per run, so a repeated effect cannot ask for two certificates
function issue(rid, studentName) {
  if (!pending.has(rid)) pending.set(rid, api('POST', '/api/runs/' + rid + '/certificate', { studentName }).finally(() => pending.delete(rid)));
  return pending.get(rid);
}
function openCertificate(certificate, alive) {
  db.certs.put(certificate);
  if (alive()) location.replace('/#/certificate/' + certificate.id);
}

function NameForm({ rid, error }) {
  const alive = useAlive();
  const [name, setName] = useState(learnerName);
  const [status, setStatus] = useState(null);
  const submit = async () => {
    try {
      const r = await issue(rid, name.trim());
      db.cache.set('learnerName', name.trim());
      openCertificate(r.certificate, alive);
    } catch (e) { if (alive()) setStatus({ bad: true, text: errText(e) }); }
  };
  return (
    <Wrap>
      <div className="center" style={{ padding: '8px 0 24px' }}>
        <h1>Your certificate</h1>
        <p className="muted" style={{ margin: '6px 0 14px' }}>{error.status === 403 ? error.message : error.status === 400 ? 'Enter the name to print on the certificate.' : errText(error)}</p>
        {error.status === 403 ? <a className="btn pri" href={'/#/run/' + rid}>Back to work</a> : (
          <div className="card">
            <div className="field" style={{ marginTop: '0' }}>
              <label>Name on the certificate</label>
              <input value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder="Your full name" aria-label="Name on the certificate" />
            </div>
            <button className="btn pri block" type="button" style={{ marginTop: '14px' }} onClick={submit}>Get my certificate</button>
            <StatusBox status={status} />
          </div>
        )}
      </div>
    </Wrap>
  );
}

export function SimRunCertificate({ rid }) {
  const { error } = useLoad(async alive => {
    const r = await issue(rid, learnerName() || undefined);
    openCertificate(r.certificate, alive);
  });
  if (error) return <NameForm rid={rid} error={error} />;
  return <Loading>Preparing your certificate...</Loading>;
}
