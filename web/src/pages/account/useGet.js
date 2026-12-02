import { useEffect, useState } from 'react';
import { api } from '../../lib.js';

// Loads one GET endpoint: { loading }, { data } or { error }. Give the component a key per url.
export function useGet(url) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    api('GET', url).then(data => { if (live) setState({ data }); }, error => { if (live) setState({ error }); });
    return () => { live = false; };
  }, [url]);
  return state;
}
