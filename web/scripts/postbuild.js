// Keeps the original app reachable at /classic.html for the screens that are not ported to React yet.
import fs from 'node:fs';

fs.copyFileSync(new URL('../../public/index.html', import.meta.url), new URL('../dist/classic.html', import.meta.url));

// The original offline cache would serve stale pages across the two apps, so this build ships a worker that removes itself.
fs.writeFileSync(new URL('../dist/sw.js', import.meta.url),
  "self.addEventListener('install', () => self.skipWaiting());\n" +
  "self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.map(n => caches.delete(n)))).then(() => self.registration.unregister())));\n");
