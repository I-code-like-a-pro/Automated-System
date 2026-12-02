// Small pieces shared by the course screens. All AI-written text is rendered as React text, so it can never run as code.
import { useEffect, useState } from 'react';
import { pct } from '../../lib.js';
import { errText, loadCourse, safeUrl } from './helpers.js';

/* a status line is null, { text } while working, or { fail } */
export const working = text => ({ text });
export const failed = text => ({ fail: text });
export const ticker = (setStatus, label) => (ms, slow) => setStatus(working((slow ? 'Connection is slow, still trying... ' : label + ' ') + Math.round(ms / 1000) + 's (usually under a minute)'));

export function Status({ status, children }) {
  return (
    <div aria-live="polite">
      {status && status.text && <p className="dim">{status.text}</p>}
      {status && status.fail && <div className="notice bad">{status.fail}</div>}
      {children}
    </div>
  );
}

/* lesson text: short paragraphs, "- " bullets and **bold** only */
const inline = text => text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i) => (/^\*\*[^*]+\*\*$/.test(part) ? <strong key={i}>{part.slice(2, -2)}</strong> : part));

export function Rich({ text }) {
  return (
    <div className="rich">
      {String(text).split(/\n\s*\n/).map((block, i) => {
        const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length && lines.every(l => /^[-*] /.test(l))) return <ul key={i}>{lines.map((l, n) => <li key={n}>{inline(l.replace(/^[-*] /, ''))}</li>)}</ul>;
        return <p key={i}>{inline(lines.join(' '))}</p>;
      })}
    </div>
  );
}

const HOW = { 'web-search': 'Examples and facts below were checked on the web.', knowledge: 'The AI judged this topic needed no web search.', wikipedia: 'Background taken from Wikipedia.', page: 'Based on the web page the author supplied.' };

export function Sources({ sources, via }) {
  const how = HOW[via] || '';
  const links = (sources || []).map(s => ({ title: s.title, url: safeUrl(s.url) })).filter(s => s.url);
  if (!links.length && !how) return null;
  return (
    <section className="sources">
      <h3>Sources</h3>
      {how && <p className="small dim">{how}</p>}
      {links.length
        ? <ul className="small">{links.map((s, i) => <li key={i}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a></li>)}</ul>
        : <p className="small dim">No web sources were used for this part.</p>}
      <p className="small dim">Written by AI. Check important facts against the sources, especially for health, legal or money decisions.</p>
    </section>
  );
}

export function ProgressBar({ value }) {
  return <div className="bar" role="progressbar" aria-valuenow={value} aria-valuemin="0" aria-valuemax="100"><i className="verified" style={{ width: pct(value) + '%' }} /></div>;
}

export function Problem({ title, text, href = '/#/learn', link = 'Back to courses' }) {
  return <div className="card"><h2>{title}</h2>{text && <p>{text}</p>}<a href={href}>{link}</a></div>;
}

/* loads a course (server first, offline copy as a fallback): null while loading, then { course } or { error } */
export function useCourse(id) {
  const [state, setState] = useState(null);
  useEffect(() => {
    let live = true;
    loadCourse(id).then(course => { if (live) setState({ course }); }, e => { if (live) setState({ error: errText(e) }); });
    return () => { live = false; };
  }, [id]);
  return state;
}
