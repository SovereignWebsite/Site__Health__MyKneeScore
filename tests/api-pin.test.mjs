// The template API copy in site/api/v0/v0.3 is the frozen release, byte for byte: every file in its manifest is there
// with the listed sha256, nothing else is, and the manifest is the one cl-1.health.template published
// (v0.3 frozen at 8fd6e02, sha256 f7eeda179918db71ce2c35446ccff838b14e068b5e1e851ed8b818a00f950303, from cl-1.health.template, 14 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const DIR = new URL('../site/api/v0/v0.3/', import.meta.url).pathname;
const sha = (b) => createHash('sha256').update(b).digest('hex');

test('site/api/v0/v0.3 matches the published v0.3 manifest exactly', () => {
  const raw = readFileSync(join(DIR, 'manifest.json'));
  assert.equal(sha(raw), 'f7eeda179918db71ce2c35446ccff838b14e068b5e1e851ed8b818a00f950303');
  const m = JSON.parse(raw);
  assert.equal(m.version, 'v0.3');
  for (const f of m.files) assert.equal(sha(readFileSync(join(DIR, f.path))), f.sha256, f.path);
  const on = []; (function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else on.push(relative(DIR, p)); } })(DIR);
  assert.deepEqual(on.filter((p) => p !== 'manifest.json').sort(), m.files.map((f) => f.path).sort());
});

// js/mks-store.mjs hands this site's whole config to configure(); an unknown or bad key would make openStore() return
// null and quietly turn Google mode off (Semgrep hand review of api-v0.3).
test('configure() accepts this site\'s config.js as it is', async () => {
  const { configure, getConfig, CONFIG_KEYS } = await import('../site/api/v0/v0.3/site-config.mjs');
  const { config } = await import('../site/js/config.js');
  for (const k of Object.keys(config)) assert.ok(CONFIG_KEYS.includes(k), k);
  configure({ ...config });
  assert.equal(getConfig().productName, 'My Knee Score');
  assert.equal(getConfig().staySignedIn, true);
  configure();
});
