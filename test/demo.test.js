'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server');

test('one-click demo never calls the AI, so it stays fast when a key is set', async t => {
  let calls = 0;
  const never = async () => { calls++; throw new Error('the demo must not call the AI'); };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skillbridge-demo-'));
  const was = process.env.DEMO;
  process.env.DEMO = '1';
  const app = createApp({ dataDir: dir, deps: { aiGrade: never, aiReview: never } });
  await new Promise(r => app.server.listen(0, r));
  t.after(() => { if (was === undefined) delete process.env.DEMO; else process.env.DEMO = was; app.db.flushNow(); app.server.close(); });

  const res = await fetch('http://127.0.0.1:' + app.server.address().port + '/api/demo', { method: 'POST', headers: { 'content-type': 'application/json', 'x-owner-key': 'ab'.repeat(24) }, body: '{}' });
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.ok(body.evidence.length >= 8);
  assert.equal(calls, 0);
});
