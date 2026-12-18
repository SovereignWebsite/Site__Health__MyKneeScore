// The profile (Dinis, 14 Dec 2026: which knee, year of birth, sex, and an optional note, approved in this site's keeper
// session; the note needs a text answer, which came with API v0.8). Kept in a further encrypted spreadsheet in the
// person's own Drive, "My Knee Score about you", opened under the same sign-in (sheet('about'); same data key, every
// cell enc3, the note padded so its length does not show; pointer mykneescore.sheet.about.json in app data).
// Every field is optional; one row is kept (a change saves the new row, then removes the older ones).
// A sheet's columns are checked exactly on every read, so the note could not be added to the earlier "profile" sheet
// (v0.3, no note): a profile saved there is copied here once, and that sheet is then emptied.
export const PROFILE_LABEL = 'My Knee Score profile';
const SHEET = 'about', TITLE = 'My Knee Score about you', LEGACY = 'profile';
const KNEE = { id: 'knee', text: 'Which knee', type: 'choice', optional: true,
  options: [{ value: 'left', label: 'Left knee' }, { value: 'right', label: 'Right knee' }, { value: 'both', label: 'Both knees' }] };
const SEX = { id: 'sex', text: 'Sex', type: 'choice', optional: true,
  options: [{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'not-said', label: 'Prefer not to say' }] };
const born = () => ({ id: 'born', text: 'Year of birth', type: 'number', optional: true, min: 1900, max: new Date().getFullYear(), step: 1 });
export const NOTE_MAX = 500;
export const profileQuestions = () => Object.freeze([KNEE, born(), SEX,
  { id: 'note', text: 'A note', type: 'text', optional: true, maxLength: NOTE_MAX }]);
const legacyQuestions = () => Object.freeze([KNEE, born(), SEX]);

export const openProfile = (store) => store.sheet(SHEET, profileQuestions(), { title: TITLE });

const newest = (rows) => rows.slice().sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0] || null;

// The newest row, or null. With none yet, a profile in the earlier sheet is copied here first.
// The earlier sheet, or null if it cannot open. list() never creates it.
const openLegacy = (store) => { try { return store.sheet(LEGACY, legacyQuestions()); } catch { return null; } };
// Empty the earlier sheet if it still holds rows (a remove that failed after a copy, review MKS-7).
async function emptyLegacy(store) {
  const legacy = openLegacy(store);
  if (!legacy) return;
  const old = await legacy.list();
  if (old.length) await legacy.remove(old.map((r) => r.id));
}
export async function readProfile(sheet, store) {
  let p = newest((await sheet.list()).filter((r) => r.label === PROFILE_LABEL));
  // With a profile here, the earlier sheet is not opened (9 requests to Google on every load; Dinis, 17 Dec 2026: "we
  // really need to fix this"). Nothing can come back from it while this sheet holds a profile, as the copy below runs
  // only when it holds none; and Remove my profile empties the earlier sheet first (clearProfile, review MKS-7).
  if (p || !store) return p;
  const legacy = openLegacy(store);
  if (!legacy) return null;
  const old = await legacy.list();
  const last = newest(old.filter((r) => r.label === PROFILE_LABEL));
  if (!last) return null;
  p = await writeProfile(sheet, { ...last.answers, note: null });
  await legacy.remove(old.map((r) => r.id)); // the copy is saved: the earlier sheet is emptied
  return p;
}

// Saving a profile also tries once to empty the earlier sheet, should an old copy be left there (review MK-R5: the
// read no longer opens it). A failure there does not stop the save.
export async function saveProfileAndTidy(sheet, answers, store) {
  const p = await writeProfile(sheet, answers);
  if (store) { try { await emptyLegacy(store); } catch { /* tried again at the next save or at Remove my profile */ } }
  return p;
}

// Save answers ({ knee, born, sex, note }, each a value or null) as the one profile row; returns the new row.
export async function writeProfile(sheet, answers) {
  const before = await sheet.list();
  const note = typeof answers.note === 'string' && answers.note.trim() ? answers.note.trim() : null;
  const item = { id: crypto.randomUUID().replace(/-/g, ''), savedAt: new Date().toISOString(), label: PROFILE_LABEL,
    answers: { knee: answers.knee ?? null, born: answers.born ?? null, sex: answers.sex ?? null, note } };
  await sheet.save(item);
  if (before.length) await sheet.remove(before.map((r) => r.id));
  return item;
}

// Remove my profile empties the earlier sheet too, so an old copy can never come back (review MKS-7).
export async function clearProfile(sheet, store) {
  // The earlier sheet first: if emptying it fails, this profile stays and nothing can be copied back (review MKS-7).
  if (store) await emptyLegacy(store);
  const before = await sheet.list();
  if (before.length) await sheet.remove(before.map((r) => r.id));
}

// "Right knee · born 1975 · Female", or '' when nothing is filled in (the note is shown on its own).
export function profileText(p) {
  if (!p) return '';
  const a = p.answers || {};
  const label = (q, v) => q.options.find((o) => o.value === v)?.label;
  return [label(KNEE, a.knee), a.born ? `born ${a.born}` : '', a.sex && a.sex !== 'not-said' ? label(SEX, a.sex) : ''].filter(Boolean).join(' · ');
}
