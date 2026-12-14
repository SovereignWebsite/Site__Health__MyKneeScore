// The profile (Dinis, 14 Dec 2026, approved in this site's keeper session: which knee, year of birth, sex): a second
// spreadsheet, "My Knee Score profile", in the person's own Drive, opened under the same sign-in through the template
// API v0.3 sheet('profile') (same data key, every cell encrypted, pointer mykneescore.sheet.profile.json in app data).
// Every field is optional. One row is kept: a change saves the new row, then removes the older ones.
export const PROFILE_LABEL = 'My Knee Score profile';
export const profileQuestions = () => Object.freeze([
  { id: 'knee', text: 'Which knee', type: 'choice', optional: true,
    options: [{ value: 'left', label: 'Left knee' }, { value: 'right', label: 'Right knee' }, { value: 'both', label: 'Both knees' }] },
  { id: 'born', text: 'Year of birth', type: 'number', optional: true, min: 1900, max: new Date().getFullYear(), step: 1 },
  { id: 'sex', text: 'Sex', type: 'choice', optional: true,
    options: [{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'not-said', label: 'Prefer not to say' }] },
]);

export const openProfile = (store) => store.sheet('profile', profileQuestions());

// The newest row, or null.
export async function readProfile(sheet) {
  const rows = await sheet.list();
  return rows.slice().sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0] || null;
}

// Save answers ({ knee, born, sex }, each a value or null) as the one profile row; returns the new row.
export async function writeProfile(sheet, answers) {
  const before = await sheet.list();
  const item = { id: crypto.randomUUID().replace(/-/g, ''), savedAt: new Date().toISOString(), label: PROFILE_LABEL,
    answers: { knee: answers.knee ?? null, born: answers.born ?? null, sex: answers.sex ?? null } };
  await sheet.save(item);
  if (before.length) await sheet.remove(before.map((r) => r.id));
  return item;
}

// Remove every profile row.
export async function clearProfile(sheet) {
  const before = await sheet.list();
  if (before.length) await sheet.remove(before.map((r) => r.id));
}

// "Right knee · born 1975 · Female", or '' when nothing is filled in.
export function profileText(p) {
  if (!p) return '';
  const qs = profileQuestions(), a = p.answers || {};
  const label = (id) => qs.find((q) => q.id === id).options.find((o) => o.value === a[id])?.label;
  return [label('knee'), a.born ? `born ${a.born}` : '', a.sex && a.sex !== 'not-said' ? label('sex') : ''].filter(Boolean).join(' · ');
}
