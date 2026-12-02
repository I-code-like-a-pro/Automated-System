// Simulation certificates: the full certificate page and the short version shown on the public Verify page.
import { fmtDate, pct } from '../../lib.js';
import { useStore } from '../../store.jsx';
import { Chip, Wrap } from './parts.jsx';
import { STATUS_LABEL, copyText, download } from './util.js';

function linkedInUrl(c, link) {
  const d = new Date(c.issuedAt);
  return 'https://www.linkedin.com/profile/add?' + new URLSearchParams({ startTask: 'CERTIFICATION_NAME', name: c.jobTitle + ' Career Simulation', organizationName: 'SkillBridge', issueYear: String(d.getFullYear()), issueMonth: String(d.getMonth() + 1), certUrl: link, certId: c.id });
}

// ok: overall verdict. local: the in-browser signature check (true, false or null when it could not run). serverValid: the registry's answer.
export function SimCertificateView({ cert, ok, local, serverValid }) {
  const { toast } = useStore();
  const link = location.origin + '/verify/' + cert.id, first = cert.studentName.split(/\s+/)[0], n = cert.workLog.length;
  const flex = { flex: '1 1 150px' };
  return (
    <div className="sim">
      <div className="noprint">
        <div className={'valid-box ' + (ok ? 'ok' : 'bad')} style={{ marginBottom: '14px' }}>
          <b>{ok ? 'Authentic and unaltered' : 'FAILED: this certificate does not match its signature'}</b>
          {'Signature ' + (local === true ? 'checked in your browser with the issuer\'s public key' + (serverValid ? ' and by the issuer\'s registry.' : '.') : local === null ? 'checked by the issuer\'s registry.' : 'did not match.')}
        </div>
      </div>
      <Chip cls="ok">Simulation complete</Chip>
      <h1 style={{ margin: '10px 0 4px' }}>{'Congratulations, ' + first}</h1>
      <p className="muted">Your certificate is ready to share with employers.</p>
      <div className="paper" style={{ marginTop: '20px' }}>
        <span className="logo">skillbridge</span>
        <div className="kicker">Career Simulation Certificate</div>
        <div className="name">{cert.studentName}</div>
        <div className="kicker">{'has completed a ' + n + '-day work simulation as'}</div>
        <div className="role">{cert.jobTitle}</div>
        <div className="kicker">{'at ' + cert.company + ' (simulated workplace)'}</div>
        <div className="pstats">
          {[[n, n > 1 ? 'workdays' : 'workday'], [cert.onTime + '/' + n, 'on-time check-ins'], [cert.overallScore + '%', cert.grade]].map((x, i) => <div key={i}><b>{x[0]}</b><span>{x[1]}</span></div>)}
        </div>
        <div className="sign">
          <div>
            <span className="sg">{cert.manager.name}</span>
            <small>{cert.manager.role + ', ' + cert.company}</small>
            <small>{'Simulated manager, ' + (cert.aiDesigned ? 'AI-built scenario' : 'hand-written scenario')}</small>
          </div>
          <div className="seal">VERIFIED<br />BY<br />SKILLBRIDGE</div>
        </div>
        <div className="code">{'Issued ' + fmtDate(cert.issuedAt) + ' · Verify at ' + link}</div>
      </div>
      <div className="row noprint" style={{ marginTop: '16px', flexWrap: 'wrap' }}>
        <a className="btn pri" style={flex} href={linkedInUrl(cert, link)} target="_blank" rel="noopener noreferrer">Add to LinkedIn</a>
        <button className="btn out" type="button" style={flex} onClick={() => window.print()}>Print or save PDF</button>
        <button className="btn out" type="button" style={flex} onClick={() => copyText(link, 'Verification link', toast)}>Copy link</button>
        <button className="btn out" type="button" style={flex} onClick={() => download('skillbridge-certificate-' + cert.id + '.json', JSON.stringify(cert, null, 2))}>Download signed file</button>
      </div>
      <section className="sect">
        <h2>What this certificate proves</h2>
        <div className="card" style={{ marginTop: '12px' }}>
          {cert.rows.map((r, i) => (
            <div className="skill" key={i}>
              <div className="sh"><span>{r.label}</span><span>{r.score + '%'}</span></div>
              <div className="bar"><i style={{ width: pct(r.score) + '%' }} /></div>
              <p>{r.note}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="sect">
        <h2>Work log</h2>
        <div className="card" style={{ marginTop: '12px' }}>
          {cert.workLog.map(l => (
            <div className="logrow" key={l.day}>
              <div className="lr"><b>{'Day ' + l.day + ': ' + l.theme}</b><Chip cls={l.status === 'late' ? 'warn' : 'ok'}>{STATUS_LABEL[l.status]}</Chip></div>
              <div className="lr muted"><span>{'In ' + l.clockIn + ' · Out 5:00 PM'}</span><span>{'Task ' + l.task + '% · Decision ' + l.decision + '%'}</span></div>
            </div>
          ))}
        </div>
      </section>
      <p className="small muted" style={{ marginTop: '18px' }}>{cert.statement}</p>
      <p className="xs muted" style={{ marginTop: '6px' }}>Certificate ID <code className="id">{cert.id}</code></p>
      <a className="btn out block noprint" style={{ marginTop: '24px' }} href="/#/">Try another simulation</a>
    </div>
  );
}

// A simulation certificate shown on the public Verify page.
export function SimCertificate({ record: cert, valid }) {
  return (
    <div className="card">
      <h2>{'Simulation certificate: ' + cert.jobTitle}</h2>
      <p><b>{cert.studentName}</b>{' · ' + cert.company + ' (simulated workplace) · ' + cert.days + ' workday' + (cert.days > 1 ? 's' : '') + ' · ' + cert.grade}</p>
      <div className="row" style={{ marginTop: '0' }}><span className={'score ' + (valid ? 'pass' : 'fail')}>{cert.overallScore + '%'}</span><span className="dim">{'Issued ' + fmtDate(cert.issuedAt)}</span></div>
      <ul className="small">{cert.rows.map((r, i) => <li key={i}>{r.label + ': ' + r.score + '% (' + r.note + ')'}</li>)}</ul>
      <p className="small dim">{cert.statement}</p>
      <details>
        <summary>Technical details</summary>
        <p className="small">Certificate ID: <code className="id">{cert.id}</code></p>
        <p className="small">{'Signature (' + (cert.alg || 'Ed25519') + '): '}<code className="id">{cert.signature}</code></p>
      </details>
    </div>
  );
}
