// Work simulations. matchSim(hash) returns the screen for a simulation route, or null if the hash belongs to someone else.
import SimHome from './Home.jsx';
import SimDetail from './Detail.jsx';
import SimWorkday from './Workday.jsx';
import { SimClockIn, SimResume, SimRunCertificate, SimSummary } from './Run.jsx';

export { SimCertificate, SimCertificateView } from './Certificate.jsx';

const RUN = '^#\\/run\\/(run_[a-f0-9]{12})';
const DAY = RUN + '\\/day\\/([123])';
const ROUTES = [
  [/^(?:#\/?)?$/, () => <SimHome key="sim-home" />],
  [/^#\/sim\/(sim_[a-f0-9]{10})$/, id => <SimDetail key={'sim-' + id} id={id} />],
  [new RegExp(RUN + '$'), rid => <SimResume key={'sim-resume-' + rid} rid={rid} />],
  [new RegExp(DAY + '$'), (rid, n) => <SimClockIn key={'sim-clockin-' + rid + '-' + n} rid={rid} n={Number(n)} />],
  [new RegExp(DAY + '\\/work$'), (rid, n) => <SimWorkday key={'sim-work-' + rid + '-' + n} rid={rid} n={Number(n)} />],
  [new RegExp(DAY + '\\/summary$'), (rid, n) => <SimSummary key={'sim-summary-' + rid + '-' + n} rid={rid} n={Number(n)} />],
  [new RegExp(RUN + '\\/certificate$'), rid => <SimRunCertificate key={'sim-cert-' + rid} rid={rid} />],
];

export function matchSim(hash) {
  for (const [pattern, screen] of ROUTES) {
    const m = pattern.exec(hash);
    if (m) return screen(...m.slice(1));
  }
  return null;
}
