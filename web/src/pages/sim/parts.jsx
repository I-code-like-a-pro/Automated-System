// Small visual pieces shared by the simulation screens.
import { Fragment } from 'react';
import { DAY_PLAN, colorOf, errText, initials } from './util.js';

export const Wrap = ({ children }) => <div className="sim">{children}</div>;
export const Loading = ({ children }) => <p className="loading">{children || 'Loading...'}</p>;

export function Icon({ paths, size = 24 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths.map(d => {
        if (!d.startsWith('c:')) return <path d={d} key={d} />;
        const [cx, cy, r] = d.slice(2).split(',');
        return <circle cx={cx} cy={cy} r={r} key={d} />;
      })}
    </svg>
  );
}

export function OrgTile({ name, big }) {
  return <div className="org" style={{ background: colorOf(name), width: big ? '44px' : '28px', height: big ? '44px' : '28px', fontSize: big ? '15px' : '11px' }}>{initials(name)}</div>;
}

export const Chip = ({ cls, children }) => <span className={'chip' + (cls ? ' ' + cls : '')}>{children}</span>;

export const Crumbs = ({ parts }) => <div className="crumbs">{parts.map((p, i) => <Fragment key={i}>{i > 0 && ' › '}{p}</Fragment>)}</div>;

export const Rail = () => (
  <div className="rail">
    {DAY_PLAN.map(p => <div className="step" key={p[0]}><div className="tm">{p[0]}</div><div className="tx"><b>{p[1]}</b><span className="small muted">{p[2]}</span></div></div>)}
  </div>
);

// status is null, { text } or { text, bad: true }
export const StatusBox = ({ status }) => (
  <div aria-live="polite">{status && (status.bad ? <div className="notice bad">{status.text}</div> : <p className="small muted">{status.text}</p>)}</div>
);

export function Problem({ title, error, href, link, button }) {
  return <Wrap><div className="card"><h2>{title}</h2><p>{errText(error)}</p><a className={button ? 'btn pri' : undefined} href={href}>{link}</a></div></Wrap>;
}
