import { useEffect, useState } from 'react';
import { Verifier, api, db, fmtDate, isNetworkError } from '../../lib.js';
import { useStore } from '../../store.jsx';
import { LEVEL_LABEL, copyText, download } from './helpers.js';
import { Problem } from './ui.jsx';
import { SimCertificate, SimCertificateView } from '../sim/Certificate.jsx'; // work-simulation certificates have their own design

function CourseCertificate({ cert, ok, local, serverValid }) {
  const { toast } = useStore();
  const signatureNote = 'Signature ' + (local === true ? 'checked in your browser with the issuer\'s public key' + (serverValid ? ' and by the issuer\'s registry.' : '.') : local === null ? 'checked by the issuer\'s registry.' : 'did not match.');
  const link = location.origin + '/verify/' + cert.id;
  return (
    <>
      <div className="noprint">
        <p><a href="/#/learn">← All courses</a></p>
        <div className={'valid-box ' + (ok ? 'ok' : 'bad')}><b>{ok ? 'Authentic and unaltered' : 'FAILED: this certificate does not match its signature'}</b>{signatureNote}</div>
      </div>
      <section className="certificate">
        <div className="cert-brand">SkillBridge</div>
        <div className="cert-kicker">Certificate of completion</div>
        <p className="cert-line">This certifies that</p>
        <h1 className="cert-name">{cert.studentName}</h1>
        <p className="cert-line">has successfully completed the course</p>
        <h2 className="cert-course">{cert.courseTitle}</h2>
        <p className="cert-line">{(LEVEL_LABEL[cert.courseLevel] || cert.courseLevel) + ' level · ' + cert.grade + ' · overall score ' + cert.overallScore + '%'}</p>
        <div className="cert-modules">
          {cert.modules.map((m, i) => <div key={i}><span>{m.title}</span><b>{m.score + '%'}</b></div>)}
          <div className="final"><span>Final exam</span><b>{cert.finalScore + '%'}</b></div>
        </div>
        <p className="cert-date">{'Issued ' + fmtDate(cert.issuedAt)}</p>
        <p className="cert-small">{cert.statement}</p>
        <p className="cert-small">Verify at <code>{link}</code> · Certificate ID <code>{cert.id}</code></p>
      </section>
      <div className="row noprint">
        <button type="button" onClick={() => window.print()}>Print or save as PDF</button>
        <button className="alt" type="button" onClick={() => copyText(link, 'Verification link', toast)}>Copy verification link</button>
        <button className="alt" type="button" onClick={() => download('skillbridge-certificate-' + cert.id + '.json', JSON.stringify(cert, null, 2))}>Download signed file</button>
      </div>
      <p className="small dim noprint">Employers can paste the link or ID on the Verify page. The signed file can be checked without trusting this page.</p>
    </>
  );
}

/* the #/certificate/ page */
export default function Certificate({ id }) {
  const { keys, ready } = useStore();
  const [found, setFound] = useState(null); // { cert, serverValid } or { error }
  const [checked, setChecked] = useState(null); // { local }: result of the in-browser signature check

  useEffect(() => {
    let live = true;
    (async () => {
      const saved = db.certs.get(id);
      try {
        const r = await api('GET', '/api/verify/' + encodeURIComponent(id));
        if (live) setFound({ cert: r.evidence, serverValid: r.valid });
      } catch (e) {
        if (!live) return;
        setFound(saved ? { cert: saved, serverValid: null } : { error: isNetworkError(e) ? 'You appear to be offline and this certificate is not saved on this device.' : e.message });
      }
    })();
    return () => { live = false; };
  }, [id]);

  const cert = found && found.cert;
  useEffect(() => {
    if (!cert || !ready) return undefined; // wait until the public keys have been fetched (or the fetch has failed)
    let live = true;
    (async () => {
      let local = null; // null: cannot check in this browser, or no keys yet
      if (keys) { try { local = await Verifier.verify(cert, keys); } catch { /* cannot check here */ } }
      if (live) setChecked({ local });
    })();
    return () => { live = false; };
  }, [cert, ready, keys]);

  if (found && found.error) return <Problem title="Certificate not found" text={found.error} />;
  if (found && (!cert || cert.kind !== 'certificate')) return <Problem title="This is not a certificate" />;
  if (!found || !checked) return <p className="loading">Opening the certificate...</p>;

  const { local } = checked, { serverValid } = found;
  const ok = serverValid !== false && local !== false;
  const View = cert.certType === 'simulation' ? SimCertificateView : CourseCertificate;
  return <View cert={cert} ok={ok} local={local} serverValid={serverValid} />;
}

function CourseSummary({ cert, valid }) {
  return (
    <div className="card">
      <h2>{'Certificate: ' + cert.courseTitle}</h2>
      <p><b>{cert.studentName}</b>{' · ' + (LEVEL_LABEL[cert.courseLevel] || cert.courseLevel) + ' · ' + cert.grade}</p>
      <div className="row" style={{ marginTop: 0 }}><span className={'score ' + (valid ? 'pass' : 'fail')}>{cert.overallScore + '%'}</span><span className="dim">{'Issued ' + fmtDate(cert.issuedAt)}</span></div>
      <p className="small dim">{cert.statement}</p>
      <ul className="small">
        {cert.modules.map((m, i) => <li key={i}>{m.title + ': ' + m.score + '%'}</li>)}
        <li>{'Final exam: ' + cert.finalScore + '%'}</li>
      </ul>
      <details>
        <summary>Technical details</summary>
        <p className="small">Certificate ID: <code className="id">{cert.id}</code></p>
        <p className="small">Signed evidence IDs: <code className="id">{(cert.evidenceIds || []).join(', ')}</code></p>
        <p className="small">{'Signature (' + (cert.alg || 'Ed25519') + '): '}<code className="id">{cert.signature}</code></p>
      </details>
    </div>
  );
}

/* a certificate (course or simulation) shown on the public Verify page */
export function LearnCertificate({ record, valid }) {
  return record.certType === 'simulation' ? <SimCertificate record={record} valid={valid} /> : <CourseSummary cert={record} valid={valid} />;
}
