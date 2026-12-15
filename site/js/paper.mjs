// Scores typed in from a paper test (Dinis, 14 Dec 2026, asked; decided by cl-1.decisions 15:13Z): a further
// encrypted spreadsheet, "My Knee Score paper scores", through API v0.8's typed results (sheet(..., { typedScore }),
// saveTyped). Each row is the test's date (saved at local noon), the score (a whole number, 0 to 100) and an optional
// note; no answers. The main results sheet does not take typed scores (v0.8 refuses them there).
import { LABEL } from './mks-store.mjs';
const SHEET = 'paper', TITLE = 'My Knee Score paper scores';
// The carrier question (v0.8: the first question of a typed sheet is a number, scale, boolean or choice, not optional).
const QUESTIONS = Object.freeze([{ id: 'score', text: 'Score', type: 'number', min: 0, max: 100, step: 1 }]);
const TYPED = Object.freeze({ label: LABEL, min: 0, max: 100, step: 1, earliest: '1990-01-01' });

export const openPaper = (store) => store.sheet(SHEET, QUESTIONS, { title: TITLE, typedScore: TYPED });
export const listPaper = async (sheet) => (await sheet.list()).filter((r) => r.typed);
export async function savePaper(sheet, { date, score, note }) {
  const id = crypto.randomUUID().replace(/-/g, '');
  await sheet.saveTyped({ id, label: LABEL, date, score, note: note && note.trim() ? note.trim() : undefined });
  return id;
}
export const removePaper = (sheet, ids) => sheet.remove(ids);
