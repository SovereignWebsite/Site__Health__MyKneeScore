// The Drive panel in a real browser (Playwright), with drive-store.mjs and gis.mjs replaced by in-page fakes, so the
// flows can fail on purpose: no Google, no network, fictional answers only. Skips where Playwright is not installed
// (the deploy's test step); tools/check.sh's container and an agent's session have it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const require = createRequire(import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { try { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); } catch { /* not installed */ } }
const ROOT = new URL('../site/', import.meta.url).pathname;
const ORIGIN = 'https://mykneescore.health.sovereignweb.site';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };

// fail: { grant: n, save: n } makes the first n calls of each fail.
const fakeStore = (fail) => `
const fail = ${JSON.stringify(fail)}; const calls = { signIn: 0, grant: 0, save: 0 }; const saved = [];
window.__drive = { calls, saved };
const err = (code) => Object.assign(new Error(code), { code });
export function createDriveStore() {
  return {
    signIn: () => { calls.signIn++; return Promise.resolve({ name: 'Fictional Tester', email: 'fictional@example.com' }); },
    grantDrive: () => { calls.grant++; return calls.grant <= (fail.grant || 0) ? Promise.reject(err('drive_declined')) : Promise.resolve({ exists: false }); },
    save: (item) => { calls.save++; if (calls.save <= (fail.save || 0)) return Promise.reject(err('request')); saved.push(item); return Promise.resolve({ created: true }); },
    history: () => Promise.resolve(saved.slice()),
  };
}`;

async function page(browser, fail) {
  const ctx = await browser.newContext();
  await ctx.route(ORIGIN + '/**', (route) => {
    let p = new URL(route.request().url()).pathname; if (p.endsWith('/')) p += 'index.html';
    if (p === '/js/drive-store.mjs') return route.fulfill({ status: 200, contentType: 'text/javascript', body: fakeStore(fail) });
    if (p === '/js/gis.mjs') return route.fulfill({ status: 200, contentType: 'text/javascript', body: 'export const loadGis = () => Promise.resolve();' });
    const f = join(ROOT, p);
    if (!existsSync(f)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: TYPES[extname(f)] || 'application/octet-stream', body: readFileSync(f) });
  });
  const pg = await ctx.newPage();
  await pg.goto(ORIGIN + '/');
  await pg.waitForFunction(() => !document.getElementById('driveBox').hidden);
  return pg;
}
async function answerAll(pg) {
  for (let i = 1; i <= 10; i++) { await pg.click(`label[for="q${i}b"]`); await pg.waitForTimeout(350); }
  await pg.click('#nextBtn');
  await pg.waitForSelector('#result.show');
}

test('Drive panel flows in the browser', { skip: !chromium && 'Playwright is not installed here' }, async (t) => {
  const browser = await chromium.launch();
  try {
    await t.test('signed in at the start, a failed automatic save can be retried with the button', async () => {
      const pg = await page(browser, { save: 1 });
      await pg.click('[data-open-quiz]');
      await pg.waitForSelector('#driveGate:not([hidden])');
      await pg.click('#driveGateGo');
      await pg.waitForSelector('#driveGate', { state: 'hidden' });
      await answerAll(pg);
      await pg.waitForFunction(() => window.__drive.calls.save === 1 && !document.getElementById('driveSave').hidden);
      assert.match(await pg.textContent('#driveMsg'), /could not/i);
      await pg.click('#driveSave');
      await pg.waitForFunction(() => window.__drive.saved.length === 1);
      assert.equal(await pg.textContent('#driveMsg'), 'Saved to your Google Drive.');
      assert.equal(await pg.isVisible('#driveSave'), false);
      assert.equal(await pg.$$eval('#driveHistory li', (l) => l.length), 1);
      assert.equal((await pg.evaluate(() => window.__drive.saved[0].answers.q1)), 7.5);
    });
    await t.test('a failed Drive grant leaves the person signed out, and Continue with Google works again', async () => {
      const pg = await page(browser, { grant: 1 });
      await pg.click('[data-open-quiz]');
      await pg.waitForSelector('#driveGate:not([hidden])');
      await pg.click('#driveGateGo');
      await pg.waitForFunction(() => /Drive access/.test(document.getElementById('driveGateMsg').textContent));
      assert.equal(await pg.isVisible('#driveGate'), true);
      await pg.click('#driveGateGo');
      await pg.waitForSelector('#driveGate', { state: 'hidden' });
      await answerAll(pg);
      await pg.waitForFunction(() => window.__drive.saved.length === 1);
      assert.equal(await pg.evaluate(() => window.__drive.calls.grant), 2);
    });
    await t.test('without signing in, nothing is saved until the result screen button is used', async () => {
      const pg = await page(browser, {});
      await pg.click('[data-open-quiz]');
      await pg.click('#driveGateSkip');
      await answerAll(pg);
      assert.equal(await pg.evaluate(() => window.__drive.calls.signIn), 0);
      await pg.click('#driveSave');
      await pg.waitForFunction(() => window.__drive.saved.length === 1);
      assert.equal(await pg.textContent('#driveMsg'), 'Saved to your Google Drive.');
    });
  } finally { await browser.close(); }
});
