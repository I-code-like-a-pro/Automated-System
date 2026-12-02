// Job match, application pack, portfolios, profile and the class dashboard.
import { Cohort } from './Cohort.jsx';
import { Jobs } from './Jobs.jsx';
import { Pack } from './Pack.jsx';
import { Portfolio } from './Portfolio.jsx';
import { Profile } from './Profile.jsx';
import { PublicPortfolio } from './PublicPortfolio.jsx';
import { RequireProfile } from './shared.jsx';

export { default as GeneratorPanel } from './GeneratorPanel.jsx';
export { default as RestoreCard } from './RestoreCard.jsx';
export { restoreFromFile, syncFromServer, useSync } from './sync.js';

const PROFILE_PAGES = { '#/jobs': ['jobs', Jobs], '#/pack': ['pack', Pack], '#/portfolio': ['portfolio', Portfolio], '#/profile': ['profile', Profile] };

export function matchAccount({ path, hash }) {
  let m;
  if (/^\/verify(\/|$)/.test(path)) return null;
  if ((m = /^\/p\/([\w-]+)$/.exec(path))) return <PublicPortfolio key={'public-' + m[1]} pid={m[1]} />;
  if ((m = /^#\/cohort\/([\w-]+)$/.exec(hash))) return <Cohort key={'cohort-' + m[1]} code={m[1]} />;
  if (Object.hasOwn(PROFILE_PAGES, hash)) {
    const [key, page] = PROFILE_PAGES[hash];
    return <RequireProfile key={key} page={page} />;
  }
  return null;
}
