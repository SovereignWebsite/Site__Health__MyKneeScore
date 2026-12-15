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
