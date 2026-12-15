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
const { entryOf } = await import('../site/js/mks-timings.mjs');
test('short identifying segments are removed too (Semgrep MKS-12)', () => {
  assert.equal(cleanPath('/gmail/v1/users/me@x.org/messages/18c2f1a9b0d3e4f5'), '/gmail/v1/users/…/messages/…');
  assert.equal(cleanPath('/v4/spreadsheets/abc/values/Sheet1!A1:B2'), '/v4/spreadsheets/…/values/…');
  assert.equal(cleanPath('/a/~me/ya29.x/1234567/ok'), '/a/…/…/…/ok');
  assert.equal(cleanPath('/a/me%40x.org/ok'), '/a/…/ok');
});
test('only https requests to Google are kept, with no query (review MKS-14)', () => {
  const r = (name) => ({ name, initiatorType: 'fetch', startTime: 10.4, duration: 99.6 });
  assert.equal(entryOf(r('https://example.com/x')), null);
  assert.equal(entryOf(r('https://google.com.evil.net/x')), null);
  assert.equal(entryOf(r('http://www.googleapis.com/x')), null);
  const e = entryOf(r('https://www.googleapis.com/drive/v3/files?access_token=ya29.secret&q=name'));
  assert.deepEqual(e, { kind: 'request', host: 'www.googleapis.com', path: '/drive/v3/files', type: 'fetch', start: 10, dur: 100, status: 0 });
  assert.ok(!JSON.stringify(e).includes('ya29'));
});
test('the log keeps the latest 400 entries (review MKS-14)', () => {
  clearTimings(); for (let i = 0; i < 410; i++) mark('s' + i);
  const t = readTimings(); assert.equal(t.length, 400); assert.equal(t[0].name, 's10'); clearTimings();
});
test('entries older than seven days are dropped', () => {
  localStorage.setItem('mykneescore.timings', JSON.stringify([{ run: Date.now() - 8 * 86400000, kind: 'step', name: 'old', start: 1 }]));
  mark('new'); assert.deepEqual(readTimings().map((e) => e.name), ['new']); clearTimings();
});
test('nothing more is kept after a clear (review MKS-15)', () => {
  clearTimings({ stop: true }); mark('after'); assert.equal(readTimings().length, 0);
});
