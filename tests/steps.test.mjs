import test from 'node:test'; import assert from 'node:assert/strict';
const { stepOf } = await import('../site/js/mks-steps.mjs');
test('each kind of request to Google has plain words (Dinis, 17 Dec 2026)', () => {
  const W = 'www.googleapis.com', S = 'sheets.googleapis.com';
  assert.equal(stepOf('openidconnect.googleapis.com', '/v1/userinfo', 'GET'), 'Check who is signed in');
  assert.equal(stepOf(W, '/drive/v3/files', 'GET', 'mykneescore-config.json'), 'Find the settings file that points to your spreadsheet');
  assert.equal(stepOf(W, '/drive/v3/files', 'GET', 'mykneescore-data-key.json'), 'Find your data key');
  assert.equal(stepOf(W, '/drive/v3/files', 'GET', 'mykneescore-key.json'), 'Find the older passphrase key (checked, not used)');
  assert.equal(stepOf(W, '/drive/v3/files/abc', 'GET', 'mykneescore.sheet.paper.json'), 'Read the paper scores sheet pointer');
  assert.equal(stepOf(W, '/drive/v3/files/abc', 'GET'), 'Read a file in the app data folder');
  assert.equal(stepOf(S, '/v4/spreadsheets/abc/values/data', 'GET'), 'Read the rows');
  assert.equal(stepOf(S, '/v4/spreadsheets/abc/values/data!1:1', 'GET'), 'Read the header row');
  assert.equal(stepOf(S, '/v4/spreadsheets/abc/values/data!A1:append', 'POST'), 'Write the new row');
  assert.equal(stepOf(S, '/v4/spreadsheets/abc:batchUpdate', 'POST'), 'Delete a row');
  assert.equal(stepOf(S, '/v4/spreadsheets', 'POST'), 'Create a spreadsheet');
});
test('with the method unknown (resource timings), a cleaned path is named without guessing a read or a delete', () => {
  assert.equal(stepOf('www.googleapis.com', '/drive/v3/files/…', ''), 'Read or delete a file in the app data folder');
  assert.equal(stepOf('sheets.googleapis.com', '/v4/spreadsheets/…/values/…', ''), 'Read the rows (or write to the spreadsheet)');
  assert.equal(stepOf('www.googleapis.com', '/drive/v3/files', ''), 'Find a file in the app data folder');
});
const { kindOf, sameRequest } = await import('../site/js/mks-steps.mjs');
test('kinds for colours, and repeats', () => {
  assert.equal(kindOf('Check who is signed in'), 'sign');
  assert.equal(kindOf('Find your data key'), 'find');
  assert.equal(kindOf('Read your data key'), 'read');
  assert.equal(kindOf('Read the rows'), 'rows');
  assert.equal(kindOf('Write the new row'), 'write');
  assert.equal(kindOf('Delete a row'), 'write');
  const a = { method: 'GET', host: 'h', path: '/p', step: 'Read the rows' };
  assert.ok(sameRequest(a, { ...a })); assert.ok(!sameRequest(a, { ...a, method: 'POST' }));
});
