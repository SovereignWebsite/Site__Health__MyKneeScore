import test from 'node:test'; import assert from 'node:assert/strict';
const { mask, debugOn } = await import('../site/js/mks-debug.mjs');
test('tokens are masked wherever they appear', () => {
  assert.equal(mask('Bearer ya29.a0AbC-d_e.f'), 'Bearer [masked]');
  assert.equal(mask('https://x/?access_token=ya29.abc&q=1'), 'https://x/?access_token=[masked]&q=1');
  assert.equal(mask('{"access_token": "abc.def", "expires_in": 3599}'), '{"access_token": "[masked]", "expires_in": 3599}');
  assert.equal(mask('{"refresh_token":"1//xyz"}'), '{"refresh_token":"[masked]"}');
  assert.equal(mask('token ya29.Q-1 here'), 'token ya29.[masked] here');
  assert.equal(mask('no secrets'), 'no secrets');
});
test('debug mode is off outside a browser', () => { assert.equal(debugOn(), false); });
const { maskBody } = await import('../site/js/mks-debug.mjs');
const { createDataKey } = await import('../site/api/v0/v0.8/crypto.mjs');
test('a data key record never shows its key, compact or pretty, alone or in a multipart upload (review MKS-16)', async () => {
  const { record } = await createDataKey();
  assert.ok(record.raw && record.raw.length > 20);
  for (const text of [JSON.stringify(record), JSON.stringify(record, null, 2), `--b\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(record)}\r\n--b--`]) {
    const out = maskBody(text);
    assert.ok(!out.includes(record.raw), 'raw key hidden');
    assert.match(out, /"raw":\s*"\[masked\]"/);
  }
  assert.ok(maskBody(JSON.stringify({ files: [record] })).includes('[masked]'));
});
test('JWK private parts and wrapped keys are masked; public parts stay', () => {
  const out = JSON.parse(maskBody(JSON.stringify({ kty: 'EC', crv: 'P-256', x: 'pubx', y: 'puby', d: 'secret-d' })));
  assert.equal(out.d, '[masked]'); assert.equal(out.x, 'pubx');
  assert.equal(JSON.parse(maskBody('{"wrappedKey":"abc","n":1}')).wrappedKey, '[masked]');
  assert.equal(JSON.parse(maskBody('{"kty":"oct","k":"sym"}')).k, '[masked]');
});
test('a key record inside a JSON string is masked too (review MKS-22)', async () => {
  const { record } = await createDataKey();
  const inner = JSON.stringify({ content: JSON.stringify(record) });
  assert.ok(!maskBody(inner).includes(record.raw));
  const escapedNonJson = 'x ' + JSON.stringify(JSON.stringify(record));
  assert.ok(!maskBody(escapedNonJson).includes(record.raw));
});
