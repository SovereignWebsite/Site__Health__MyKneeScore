// The Short Knee Score saved through the template API's drive-store.mjs (site/api/v0/v0.3, unchanged copy) with this site's config:
// fictional answers only, against an in-memory Google (tests/fake-google.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeGoogle } from './fake-google.mjs';
import { createDriveStore } from '../site/api/v0/v0.3/drive-store.mjs';
import { config } from '../site/js/config.js';
import { questions } from '../site/js/short-knee-score.mjs';
import { scoreOf } from '../site/js/score.mjs';

const painStore = { savePains: async () => ({ created: 0 }), listPains: async () => ({}) };
const open = (env) => createDriveStore({ clientId: '374618197906-fictionaltestclient.apps.googleusercontent.com', questions, env,
  questionCount: questions.length, labelRule: config.responseLabel, config, painStore });
const fictional = (id, v) => ({ id, savedAt: '2026-12-13T19:00:00.000Z', label: 'Short Knee Score',
  answers: Object.fromEntries(questions.map((q) => [q.id, v])) });

test('a result is saved to the person\'s own Drive under this site\'s names, encrypted, and read back', async () => {
  const fake = fakeGoogle();
  const store = open(fake.env);
  await store.signIn();
  assert.equal((await store.grantDrive()).exists, false);
  await store.save(fictional('fictional0001', 7.5));
  const back = await store.history();
  assert.equal(back.length, 1);
  assert.equal(scoreOf(back[0].answers), 75);
  const names = [...fake.files.values()].map((f) => f.name).sort();
  assert.deepEqual(names, ['mykneescore-config.json', 'mykneescore-data-key.json']);
  assert.deepEqual([...fake.titles.values()], ['My Knee Score results']);
  // Every answer cell in the sheet is encrypted; no answer value is stored in clear.
  const [header, row] = [...fake.sheets.values()][0];
  for (const q of questions) assert.match(String(row[header.indexOf(q.id)]), /^enc2:/, q.id);
  assert.equal(row[header.indexOf('label')], 'Short Knee Score');
});

test('a label other than the site\'s, or an incomplete result, is refused', async () => {
  const fake = fakeGoogle();
  const store = open(fake.env);
  await store.signIn(); await store.grantDrive();
  await assert.rejects(store.save({ ...fictional('fictional0002', 5), label: 'Something else' }), (e) => e.code === 'invalid_response');
  const partial = fictional('fictional0003', 5); delete partial.answers.q10;
  await assert.rejects(store.save(partial), (e) => e.code === 'invalid_response');
});

test('sharing is off in phase one: no shared report can be made', async () => {
  const fake = fakeGoogle();
  const store = open(fake.env);
  await store.signIn(); await store.grantDrive();
  await store.save(fictional('fictional0004', 10));
  await assert.rejects(store.shareSnapshot({ id: 'fictional0004' }), (e) => e.code === 'disabled');
  assert.equal(config.sharing, false);
});

test('a blocked or closed Google window gives the codes mks-drive.mjs handles (G17 v0.8.0)', async () => {
  const blocked = fakeGoogle();
  blocked.env.gis.initTokenClient = (cfg) => ({ requestAccessToken: () => cfg.error_callback({ type: 'popup_failed_to_open' }) });
  await assert.rejects(open(blocked.env).signIn(), (e) => e.code === 'popup_blocked');
  const closed = fakeGoogle();
  closed.env.gis.initTokenClient = (cfg) => ({ requestAccessToken: () => cfg.error_callback({ type: 'popup_closed' }) });
  await assert.rejects(open(closed.env).signIn(), (e) => ['cancelled', 'consent'].includes(e.code));
});

test('an edit saves the changed result as a new row, then deletes the old one (My area, removeChecks)', async () => {
  const fake = fakeGoogle();
  const store = open(fake.env);
  await store.signIn(); await store.grantDrive();
  await store.save(fictional('fictional0005', 7.5));
  await store.save({ ...fictional('fictional0006', 5), savedAt: '2026-11-01T12:00:00.000Z' });
  const { removed, rows } = await store.removeChecks(['fictional0005']);
  assert.equal(removed, 1);
  assert.deepEqual(rows.map((r) => r.id), ['fictional0006']);
  assert.deepEqual((await store.history()).map((r) => r.id), ['fictional0006']);
  await assert.rejects(store.removeChecks(['fictional0005']), (e) => e.code === 'unknown_check');
});

test('the profile: a second encrypted spreadsheet, "My Knee Score profile", one row kept (Dinis approved 14 Dec 2026)', async () => {
  const { openProfile, readProfile, writeProfile, clearProfile, profileText } = await import('../site/js/profile.mjs');
  const fake = fakeGoogle();
  const store = open(fake.env);
  await store.signIn(); await store.grantDrive();
  await store.save(fictional('fictional0007', 7.5)); // the data key exists once a result is saved
  const sheet = openProfile(store);
  assert.equal(await readProfile(sheet), null);
  await writeProfile(sheet, { knee: 'right', born: 1975, sex: null });
  await writeProfile(sheet, { knee: 'left', born: 1975, sex: 'female' });
  const rows = await sheet.list();
  assert.equal(rows.length, 1, 'one row kept');
  const p = await readProfile(sheet);
  assert.deepEqual(p.answers, { knee: 'left', born: 1975, sex: 'female' });
  assert.equal(profileText(p), 'Left knee · born 1975 · Female');
  assert.ok([...fake.titles.values()].includes('My Knee Score profile'));
  assert.ok([...fake.files.values()].some((f) => f.name === 'mykneescore.sheet.profile.json'), [...fake.files.values()].map((f) => f.name).join());
  // Every profile cell is encrypted (enc3); no value in clear.
  const sid = [...fake.titles.entries()].find(([, t]) => t === 'My Knee Score profile')[0];
  const [header, row] = fake.sheets.get(sid).filter((r) => r.length);
  for (const id of ['knee', 'born', 'sex']) assert.match(String(row[header.indexOf(id)]), /^enc3:/, id);
  await assert.rejects(writeProfile(sheet, { knee: 'middle' }), (e) => e.code === 'invalid_response');
  await clearProfile(sheet);
  assert.equal(await readProfile(sheet), null);
  // The results are untouched.
  assert.deepEqual((await store.history()).map((r) => r.id), ['fictional0007']);
});
