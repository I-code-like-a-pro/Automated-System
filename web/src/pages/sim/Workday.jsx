// The workday screen. A script plays the day step by step; it stops for good as soon as the person leaves.
import { Fragment, useEffect, useRef, useState } from 'react';
import { api } from '../../lib.js';
import { useStore } from '../../store.jsx';
import { Chip, Icon, Loading, Problem, Wrap } from './parts.jsx';
import { DecisionModal, Entry, Message, MyMessage, QuizModal, TaskCard, Typing } from './workParts.jsx';
import { CANCEL, STATUS_LABEL, errText, fmtMin, sleep, toMin, useLoad } from './util.js';

const ANSWERED = ['reply', 'task', 'decision', 'quiz'];
const fmtT = t => fmtMin(toMin(t));

function useWorkday({ rid, n, data, run }) {
  const { toast } = useStore();
  const [items, setItems] = useState([]);
  const [minute, setMinute] = useState(540);
  const [modal, setModal] = useState(null);
  const session = useRef(null);

  useEffect(() => {
    const token = { off: false };
    session.current = token;
    setItems([]); setMinute(540); setModal(null);

    const people = Object.fromEntries(data.people.map(p => [p.key, p])), steps = data.day.steps, results = data.state.results || {}, mgr = data.people[0];
    let cur = 540, nextId = 0;
    const alive = () => { if (token.off) throw CANCEL; };
    const wait = async ms => { await sleep(ms); alive(); };

    async function setClock(t, snap) { // snap: replaying steps you already did
      alive();
      const target = typeof t === 'number' ? t : toMin(t), from = cur; cur = target;
      if (snap || matchMedia('(prefers-reduced-motion: reduce)').matches || from === target) { setMinute(target); return; }
      const t0 = performance.now();
      await new Promise(resolve => {
        (function step(now) {
          if (token.off) { resolve(); return; }
          const p = Math.max(0, Math.min(1, (now - t0) / 700));
          setMinute(Math.round(from + (target - from) * p));
          if (p < 1) requestAnimationFrame(step); else resolve();
        })(t0);
      });
      alive();
    }

    // feed entries: show() adds one and returns the function that removes it again
    const show = node => {
      alive();
      const id = ++nextId;
      setItems(list => [...list, { id, node }]);
      return () => setItems(list => list.filter(x => x.id !== id));
    };
    const say = (key, text, time) => show(<Message person={people[key]} text={text} time={time || fmtMin(cur)} />);
    const me = text => show(<MyMessage text={text} time={fmtMin(cur)} />);
    const sys = content => show(<Entry className="sys">{content}</Entry>);
    const typeThen = async (key, fn, instant) => {
      if (instant) return fn();
      const remove = show(<Typing person={people[key]} />);
      await wait(1000); remove(); return fn();
    };
    const post = async (i, body) => {
      try { return await api('POST', '/api/runs/' + rid + '/days/' + n + '/steps/' + i, body); }
      catch (e) { toast(errText(e)); throw e; }
    };

    async function play() {
      await setClock('09:00', true);
      sys('You clocked in at ' + data.state.clockIn + ' · ' + STATUS_LABEL[data.state.status]);
      await wait(400);
      // coming back mid-day: everything before your first unanswered step appears instantly, then the day carries on normally
      const open = steps.findIndex((s, k) => ANSWERED.includes(s.type) && !(results[k] && (s.type !== 'task' || results[k].final)));
      for (let i = 0; i < steps.length; i++) {
        alive();
        const st = steps[i], res = results[i], instant = open < 0 || i < open || !!res;
        if (st.type === 'msg') {
          await setClock(st.t, instant);
          await typeThen(st.from, () => say(st.from, st.text, fmtT(st.t)), instant);
          if (!instant) await wait(700);
        } else if (st.type === 'reply') {
          await setClock(st.t, instant);
          await typeThen(st.from, () => say(st.from, st.text, fmtT(st.t)), instant);
          if (res) { me(st.options[res.choice]); say(st.from, res.resp); continue; }
          const choice = await new Promise(resolve => {
            let picked = false;
            const remove = show(
              <Entry className="quick">
                {st.options.map((o, k) => <button type="button" key={k} onClick={() => { if (picked) return; picked = true; remove(); resolve(k); }}>{o}</button>)}
              </Entry>,
            );
          });
          alive();
          const r = await post(i, { choice });
          me(st.options[choice]);
          await typeThen(st.from, () => say(st.from, r.resp), false);
          await wait(700);
        } else if (st.type === 'task') {
          await setClock(st.t, instant);
          await new Promise(resolve => { show(<TaskCard step={st} result={res} manager={mgr} post={body => post(i, body)} onDone={resolve} />); });
          alive();
          if (!instant) await wait(1000);
        } else if (st.type === 'decision') {
          await setClock(st.t, instant);
          sys(<span><Chip cls="warn">Decision needed</Chip> <span className="small">{st.q}</span></span>);
          if (res) { me("I'll start with: " + res.title + '.' + (res.why ? ' ' + res.why : '')); say('mgr', res.fb); continue; }
          const picked = await new Promise(resolve => { setModal(<DecisionModal key={i} step={st} onPick={resolve} />); });
          alive();
          let r;
          try { r = await post(i, { k: picked.k, why: picked.why }); } finally { if (!token.off) setModal(null); }
          me("I'll start with: " + r.title + '.' + (picked.why ? ' ' + picked.why : ''));
          await typeThen('mgr', () => say('mgr', r.fb), false);
          await wait(800);
        } else if (st.type === 'break') {
          sys('Lunch break · 1:00 to 2:00 PM');
          await setClock(14 * 60, instant);
          if (!instant) await wait(900);
        } else if (st.type === 'quiz') {
          await setClock(st.t, instant);
          if (res) { sys('Afternoon check-in · ' + (res.correct ? 'correct' : 'missed')); continue; }
          await new Promise(resolve => { setModal(<QuizModal key={i} step={st} post={body => post(i, body)} onContinue={() => { setModal(null); resolve(); }} />); });
          alive();
          sys('Back to work');
          await wait(600);
        }
      }
      await setClock('16:45');
      await typeThen('mgr', () => say('mgr', n >= run.daysTotal ? 'That is a wrap on the simulation. Well done, thank you for the hard work.' : 'Good work today. Finish up and I will see you tomorrow.', fmtMin(cur)), false);
      await wait(600);
      await setClock('17:00');
      show(<Entry className="clockout"><ClockOut rid={rid} n={n} token={token} /></Entry>);
    }

    play().catch(e => {
      if (e !== CANCEL && !token.off) show(<Entry className="sys"><div className="notice bad">{'Something went wrong: ' + errText(e) + ' Your progress is saved. '}</div></Entry>);
    });
    return () => { token.off = true; };
  }, [rid, n, data, run, toast]);

  return { items, minute, modal, leave: () => { if (session.current) session.current.off = true; } };
}

function ClockOut({ rid, n, token }) {
  const { toast } = useStore();
  const [busy, setBusy] = useState(false);
  const clockOut = async () => {
    setBusy(true);
    try {
      await api('POST', '/api/runs/' + rid + '/days/' + n + '/clockout');
      if (token.off) return;
      token.off = true;
      location.href = '/#/run/' + rid + '/day/' + n + '/summary';
    } catch (e) { toast(errText(e)); setBusy(false); }
  };
  return (
    <div className="card">
      <b>It is 5:00 PM</b>
      <p className="small muted" style={{ margin: '4px 0 12px' }}>Clock out to save today&apos;s report.</p>
      <button className="btn pri block" type="button" disabled={busy} onClick={clockOut}>Clock out</button>
    </div>
  );
}

function Office({ rid, n, data, run }) {
  const { items, minute, modal, leave } = useWorkday({ rid, n, data, run });
  const progress = Math.max(0, Math.min(100, (minute - 540) / 480 * 100));
  return (
    <Wrap>
      <div className="wtop">
        <div className="wrap">
          <div className="row">
            <button className="icon" type="button" aria-label="Leave the workday (your progress is saved)" onClick={() => { leave(); location.href = '/#/'; }}><Icon paths={['M15 6l-6 6 6 6']} /></button>
            <div className="wtitle">{run.title}<small>{'Day ' + n + ' of ' + run.daysTotal + ' · ' + data.day.theme}</small></div>
            <span className="sp" />
            <span className="clockpill">{fmtMin(minute)}</span>
          </div>
          <div className="track"><span>9 AM</span><div className="bar"><i style={{ width: progress + '%' }} /></div><span>5 PM</span></div>
        </div>
      </div>
      <div className="wrap">
        <div className="chan">{'# ' + data.company.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-team · Today'}</div>
        <div className="feed">{items.map(x => <Fragment key={x.id}>{x.node}</Fragment>)}</div>
      </div>
      {modal}
    </Wrap>
  );
}

export default function SimWorkday({ rid, n }) {
  const { loading, data, error } = useLoad(async alive => {
    try {
      const day = await api('GET', '/api/runs/' + rid + '/days/' + n);
      const run = (await api('GET', '/api/runs/' + rid)).run;
      if (!alive()) return undefined;
      if (day.state.completed) { location.replace('/#/run/' + rid + '/day/' + n + '/summary'); return undefined; }
      return { day, run };
    } catch (e) {
      if (e.status === 404 && alive()) { location.replace('/#/run/' + rid + '/day/' + n); return undefined; }
      throw e;
    }
  });
  if (error) return <Problem title="Could not open the day" error={error} href={'/#/run/' + rid} link="Back" />;
  if (loading) return <Wrap><Loading>Opening your office...</Loading></Wrap>;
  return <Office rid={rid} n={n} data={data.day} run={data.run} />;
}
