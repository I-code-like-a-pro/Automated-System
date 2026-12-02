// One job: description, enrolment form, what you learn, the team and how a day runs.
import { useState } from 'react';
import { api, db } from '../../lib.js';
import { Chip, Crumbs, Icon, Loading, OrgTile, Problem, Rail, StatusBox, Wrap } from './parts.jsx';
import { SHIFT_LENGTHS, errText, learnerName, useAlive, useLoad } from './util.js';

const FACTS = [['Real workdays', 'Chat, decide, deliver and clock out'], ['Beginner level', 'No prior experience required'], ['Flexible schedule', '10 to 15 minutes per workday, at your own pace'], ['Shareable certificate', 'Signed, with a link anyone can verify']];

function Enrol({ sim }) {
  const alive = useAlive();
  const [days, setDays] = useState(1);
  const [name, setName] = useState(learnerName);
  const [status, setStatus] = useState(null);

  const enroll = async () => {
    if (name.trim().length < 2) { setStatus({ bad: true, text: 'Enter the name to print on your certificate.' }); return; }
    setStatus({ text: 'Enrolling...' });
    try {
      const r = await api('POST', '/api/sims/' + sim.id + '/runs', { days, name: name.trim() });
      db.cache.set('learnerName', name.trim());
      if (alive()) location.href = '/#/run/' + r.run.id;
    } catch (e) { if (alive()) setStatus({ bad: true, text: errText(e) }); }
  };

  return (
    <div className="card">
      <h2 style={{ fontSize: '20px' }}>Set up your simulation</h2>
      <p className="small muted" style={{ margin: '4px 0 14px' }}>Choose how long you want to work.</p>
      <div className="choices" role="radiogroup" aria-label="Simulation length" style={{ display: 'grid', gap: '10px' }}>
        {SHIFT_LENGTHS.map(([value, label, sub]) => (
          <button className="opt" type="button" role="radio" aria-checked={days === value} key={value} onClick={() => setDays(value)}>
            <span className="radio" /><div><b>{label}</b><span>{sub}</span></div>
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="nm">Name on your certificate</label>
        <input id="nm" maxLength={80} placeholder="e.g. Ada Okafor" autoComplete="name" value={name} onChange={e => setName(e.target.value)} />
      </div>
      <button className="btn pri block" type="button" style={{ marginTop: '18px' }} onClick={enroll}>Enroll for free</button>
      <StatusBox status={status} />
      <p className="xs muted" style={{ marginTop: '8px', textAlign: 'center' }}>You pick your shift start time on each day. Clock-in uses your device clock.</p>
    </div>
  );
}

const Section = ({ title, children }) => <section className="sect"><h2>{title}</h2><div style={{ height: '12px' }} />{children}</section>;

export default function SimDetail({ id }) {
  const { loading, data: s, error } = useLoad(async () => (await api('GET', '/api/sims/' + id)).sim);
  if (loading) return <Loading>Opening the simulation...</Loading>;
  if (error) return <Problem title="Simulation not found" error={error} href="/#/" link="Back to simulations" />;
  const mgr = s.people[0];
  const sources = (s.sources || []).filter(x => /^https?:/.test(x.url));
  return (
    <Wrap>
      <section className="wash" style={{ margin: '-20px -16px 0', padding: '16px 16px 24px' }}>
        <div className="wrap" style={{ padding: '0' }}>
          <Crumbs parts={[<a href="/#/">Home</a>, 'Simulations', s.title]} />
          <h1>{s.title + ' Simulation'}</h1>
          <p className="muted" style={{ marginTop: '8px' }}>{s.blurb}</p>
          <p className="small" style={{ marginTop: '12px' }}>at <b>{s.company.name}</b> · {s.company.about}</p>
          <div className="row" style={{ marginTop: '10px', flexWrap: 'wrap' }}>
            <OrgTile name={s.company.name} /><span className="small">Manager: <b>{mgr.name}</b> (AI)</span><Chip cls="blue">{s.sample ? 'Hand-written sample' : 'AI-built'}</Chip>
          </div>
        </div>
      </section>
      <div className="wrap" style={{ padding: '0' }}>
        <div className="facts">{FACTS.map(f => <div className="fact" key={f[0]}><b>{f[0]}</b><span>{f[1]}</span></div>)}</div>
        {s.disclaimer && <div className="notice warn" style={{ marginTop: '16px' }}>{s.disclaimer}</div>}
        <section className="sect"><Enrol sim={s} /></section>
        <Section title="What you'll learn">
          <ul className="checks">{s.learn.map((x, i) => <li key={i}><Icon paths={['M5 12.5l4.5 4.5L19 7.5']} size={20} /><span>{x}</span></li>)}</ul>
        </Section>
        <Section title="Skills you'll gain"><div className="chips">{s.skills.map((x, i) => <Chip key={i}>{x}</Chip>)}</div></Section>
        <Section title="Your team">
          <div className="card">
            {s.people.map(p => (
              <div className="msg" style={{ padding: '6px 0' }} key={p.key}>
                <div className="av" style={{ background: p.color }}>{p.ini}</div>
                <div className="mb"><div className="mh"><b>{p.name}</b></div><div className="small muted">{p.role + (p.key === 'mgr' ? ' · your manager' : '')}</div></div>
              </div>
            ))}
          </div>
        </Section>
        <Section title="How each day runs"><Rail /></Section>
        <Section title="Details to know">
          <div className="kv card">
            {[['Assessments', s.sample ? 'Reviewed by AI, or a checklist when AI is off' : 'Reviewed by AI'], ['Check-ins', 'Clock in and out logged'], ['Company', 'Fictional: no real firm or person'], ['Certificate', 'Verified link, signed']].map(r => (
              <div key={r[0]}><span className="k">{r[0]}</span><span className="v">{r[1]}</span></div>
            ))}
          </div>
        </Section>
        {s.sources && s.sources.length > 0 && (
          <section className="sect">
            <h2 style={{ fontSize: '18px' }}>Research behind this job</h2>
            <ul className="small" style={{ margin: '8px 0 0 18px' }}>{sources.map((x, i) => <li key={i}><a href={x.url} target="_blank" rel="noopener noreferrer">{x.title}</a></li>)}</ul>
          </section>
        )}
      </div>
    </Wrap>
  );
}
