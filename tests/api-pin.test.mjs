// The template API copy in site/api/v0/v0.1 is the frozen release, byte for byte: every file in its manifest is there
// with the listed sha256, nothing else is, and the manifest is the one cl-1.health.template published
// (sha256 7765e2d4f9c994ae77d2e2f10fa7b7354859c74321d07337ea5e9c3539335e3a, relayed by cl-1.health.conductor, 14 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const DIR = new URL('../site/api/v0/v0.1/', import.meta.url).pathname;
const sha = (b) => createHash('sha256').update(b).digest('hex');

test('site/api/v0/v0.1 matches the published v0.1 manifest exactly', () => {
  const raw = readFileSync(join(DIR, 'manifest.json'));
  assert.equal(sha(raw), '7765e2d4f9c994ae77d2e2f10fa7b7354859c74321d07337ea5e9c3539335e3a');
  const m = JSON.parse(raw);
  assert.equal(m.version, 'v0.1');
  for (const f of m.files) assert.equal(sha(readFileSync(join(DIR, f.path))), f.sha256, f.path);
  const on = []; (function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else on.push(relative(DIR, p)); } })(DIR);
  assert.deepEqual(on.filter((p) => p !== 'manifest.json').sort(), m.files.map((f) => f.path).sort());
});
