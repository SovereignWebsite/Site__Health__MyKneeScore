import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.localStorage ??= { s: {}, getItem(k) { return this.s[k] ?? null; }, setItem(k, v) { this.s[k] = v; }, removeItem(k) { delete this.s[k]; } };
globalThis.location ??= { pathname: '/my-scores.html' };
const { cleanPath, mark, readTimings, clearTimings } = await import('../site/js/mks-timings.mjs');
test('long ids are removed from paths', () => {
  assert.equal(cleanPath('/v4/spreadsheets/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/values:batchGet'), '/v4/spreadsheets/…/values:batchGet');
  assert.equal(cleanPath('/drive/v3/files'), '/drive/v3/files');
});
test('steps are kept and cleared', () => {
  clearTimings(); mark('Signing you in'); const t = readTimings();
  assert.equal(t.length, 1); assert.equal(t[0].kind, 'step'); assert.equal(t[0].name, 'Signing you in');
  clearTimings(); assert.equal(readTimings().length, 0);
});
