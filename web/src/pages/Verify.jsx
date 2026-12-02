import { useEffect, useRef, useState } from 'react';
import { Share, Verifier, api, classic, fmtDate, isNetworkError } from '../lib.js';
import { useStore } from '../store.jsx';
import { Rubric, SkillChips } from '../components.jsx';

const SCORE_NOTE = { ai: 'Assessed by AI against a published rubric.', rubric: 'Assessed by automatic checklist against a published rubric.', auto: 'Graded automatically (answer key or hidden tests).' };

function Record({ record: e, valid }) {
  if (e.kind === 'certificate') {
    return <div className="card"><h2>Certificate</h2><p><b>{e.studentName}</b> · issued {fmtDate(e.issuedAt)}</p><p>{e.statement}</p><p><a href={classic('') + '#/'}>Certificate details are still shown by the original app.</a></p></div>;
  }
  return (
    <div className="card">
      <h2>{e.taskTitle}</h2>
      <p><b>{e.studentName}</b> · {e.role === 'software-engineer' ? 'Junior Software Engineer track' : e.role}</p>
      <div className="row" style={{ marginTop: 0 }}><span className={'score ' + (valid ? 'pass' : 'fail')}>{e.score}%</span><span className={'pill ' + e.level}>{e.level}</span><span className="dim">Issued {fmtDate(e.issuedAt)}</span></div>
      <p className="small dim">{SCORE_NOTE[e.graderMode]}{e.aiGeneratedTask && ' The task itself was written by AI and checked automatically before it was offered.'}</p>
      <SkillChips skills={e.skills} />
      <Rubric rubric={e.rubric || []} />
      {e.feedback && <p className="small dim">{e.feedback}</p>}
      <details>
        <summary>Technical details</summary>
        <p className="small">Evidence ID: <code className="id">{e.id}</code></p>
        <p className="small">Submission SHA-256: <code className="id">{e.submissionHash}</code></p>
        <p className="small">Signature (Ed25519): <code className="id">{e.signature}</code></p>
      </details>
    </div>
  );
}

function Box({ ok, title, children }) {
  return <div className={'valid-box ' + (ok ? 'ok' : 'bad')}><b>{title}</b>{children}</div>;
}

export default function Verify({ id }) {
  const { keys, ready, toast } = useStore();
  const [input, setInput] = useState(id);
  const [result, setResult] = useState(null);
  const file = useRef(null);
  // Two independent checks: the signature, verified in this browser with the public key, and the issuer's registry.
  const localCheck = records => Promise.all(records.map(r => Verifier.verify(r, keys).catch(() => null)));

  const checkId = async raw => {
    const m = /((?:ev|cert)_[0-9a-f]+)/i.exec(raw);
    if (!m) { toast('Paste an evidence or certificate link or ID (it starts with ev_ or cert_)'); return; }
    setResult({ loading: 'Checking the signature...' });
    try {
      const res = await api('GET', '/api/verify/' + encodeURIComponent(m[1]));
      const [local] = await localCheck([res.evidence]);
      setResult({ one: res.evidence, local, registry: res.valid, ok: res.valid && local !== false });
    } catch (e) {
      setResult({ failTitle: isNetworkError(e) ? 'No connection' : 'Not found', fail: isNetworkError(e) ? 'Looking up an ID needs a connection. A portfolio file can be checked offline below.' : e.message });
    }
  };

  const checkFile = async () => {
    const chosen = file.current.files[0];
    if (!chosen) { toast('Choose a portfolio or backup file'); return; }
    setResult({ loading: 'Checking every signature...' });
    try {
      const records = (await Share.decode(await chosen.text())).slice(0, 60);
      const local = await localCheck(records);
      let server = null;
      if (navigator.onLine) {
        try { const res = await api('POST', '/api/verify', { records }); const good = new Set(res.results.filter(r => r.valid).map(r => r.id)); server = records.map(r => good.has(r.id)); } catch { /* offline: the browser check still works */ }
      }
      if (local.every(x => x === null) && !server) { setResult({ failTitle: 'Cannot check this file right now', fail: 'This browser cannot verify signatures offline. Connect to the internet and try again.' }); return; }
      const verdict = records.map((r, i) => (local[i] === false || (server && server[i] === false) ? false : local[i] === true || Boolean(server && server[i])));
      setResult({ many: records, verdict });
    } catch (e) { setResult({ failTitle: 'Could not check this file', fail: e.message }); }
  };

  // wait for the public keys before checking a record opened from a link
  const checked = useRef(false);
  useEffect(() => { if (id && ready && !checked.current) { checked.current = true; checkId(id); } });

  const label = ok => (ok === true ? 'valid' : ok === false ? 'INVALID' : 'not checked');
  return (
    <>
      <h1>Verify a SkillBridge credential</h1>
      <p className="dim">For employers and universities. No account needed.</p>
      <form className="card" onSubmit={e => { e.preventDefault(); checkId(input); }}>
        <label htmlFor="vid">Evidence link or ID</label>
        <input type="text" id="vid" placeholder="ev_... or a verification link" value={input} onChange={e => setInput(e.target.value)} />
        <div className="row"><button type="submit">Verify</button></div>
      </form>
      <div className="card">
        <h3>Or check a portfolio file</h3>
        <p className="small dim">A candidate can send you the file from their Portfolio page. Every signature in it is checked.</p>
        <div className="row"><input type="file" ref={file} accept=".json,application/json" aria-label="Choose a portfolio file" /><button className="alt" type="button" onClick={checkFile}>Check file</button></div>
      </div>
      <div aria-live="polite">
        {result && result.loading && <p className="loading">{result.loading}</p>}
        {result && result.fail && <Box ok={false} title={result.failTitle}>{result.fail}</Box>}
        {result && result.one && (
          <>
            <Box ok={result.ok} title={result.ok ? 'Authentic and unaltered' : 'FAILED: this record does not match its signature'}>{result.ok ? 'Issued by SkillBridge. The details below are exactly what was graded.' : 'Do not rely on this record.'}</Box>
            <div className="chips"><span className="pill">Checked in your browser: {label(result.local)}</span><span className="pill">Issuer registry: {label(result.registry)}</span></div>
            <Record record={result.one} valid={result.ok} />
            <p className="small dim">This confirms the record was issued by this system and has not been changed. It does not prove who did the work or that it was done unaided.</p>
          </>
        )}
        {result && result.many && (
          <>
            <Box ok={result.verdict.every(Boolean)} title={result.verdict.filter(Boolean).length + ' of ' + result.many.length + ' records authentic'}>{result.verdict.every(Boolean) ? 'Every record in this file is genuine and unaltered.' : 'Some records failed the signature check. Ignore those.'}</Box>
            {result.many.map((r, i) => <div key={r.id || i}><div className={'notice ' + (result.verdict[i] ? 'good' : 'bad')}>{result.verdict[i] ? 'Authentic' : 'FAILED signature'}</div><Record record={r} valid={result.verdict[i]} /></div>)}
          </>
        )}
      </div>
    </>
  );
}
