// Options at the top right of the test (Dinis, 14 Dec 2026, ~14:45Z: "say which the date you want to do, and you want
// to see the last data or the next data, because I want to go back in time on this"): the date this test is saved
// under (today, or a day before, from 1990), and, beside each question, the answer from the person's last test before
// that date or the next one after it. Shown only when signed in: the earlier tests come from their own Drive.
const $ = (id) => document.getElementById(id);
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const validDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(`${v}T12:00:00.000Z`)) &&
  new Date(`${v}T12:00:00.000Z`).toISOString().slice(0, 10) === v && v >= '1990-01-01' && v <= isoDay(new Date());

// The test to show beside the questions: the newest before the day, or the oldest after it (by the local day).
export function pick(items, dateValue, mode) {
  const dayOf = (it) => isoDay(new Date(it.savedAt));
  const sorted = items.slice().sort((a, b) => a.savedAt.localeCompare(b.savedAt));
  if (mode === 'before') return sorted.filter((it) => dayOf(it) < dateValue).pop() || null;
  if (mode === 'after') return sorted.find((it) => dayOf(it) > dateValue) || null;
  return null;
}

export function testOptions({ form, questions, scoreOf }) {
  const wrap = $('quizOptsWrap'), btn = $('quizOptsBtn'), panel = $('quizOpts'), date = $('quizDate'), note = $('quizOptsNote');
  let items = [];
  const today = () => isoDay(new Date());
  date.max = today(); date.min = '1990-01-01'; date.value = today();
  const mode = () => panel.querySelector('input[name="quizShow"]:checked').value;

  // While either option is set, one line under the bar says so, so nobody forgets (cl-1.design's spec, section 6).
  function summary(it) {
    const v = date.value, m = mode(), sum = $('quizOptsSummary'), short = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const parts = [];
    if (validDay(v) && v !== today()) parts.push(`Saved as ${short(`${v}T12:00:00`)}`);
    if (m !== 'none' && it) parts.push(`showing your ${short(it.savedAt)} answers`);
    sum.textContent = parts.join(' · ').replace(/^s/, 'S'); sum.hidden = parts.length === 0;
  }
  function show() {
    const v = date.value;
    for (const l of form.querySelectorAll('.q-was-opt')) l.classList.remove('q-was-opt');
    for (const p of form.querySelectorAll('.q-was')) p.remove();
    if (!validDay(v)) { note.textContent = 'Choose today or a day before, from 1990.'; summary(null); return; }
    const m = mode(), it = pick(items, v, m);
    summary(it);
    btn.textContent = v === today() ? 'Options' : `Options · ${day(`${v}T12:00:00`)}`;
    if (m === 'none') { note.textContent = v === today() ? '' : `This result will be saved as taken on ${day(`${v}T12:00:00`)}.`; return; }
    if (!it) { note.textContent = `You have no saved test ${m === 'before' ? 'before' : 'after'} ${day(`${v}T12:00:00`)}.`; return; }
    note.textContent = `Showing your answers from ${day(it.savedAt)} (score ${scoreOf(it.answers)}).`;
    for (const q of questions) {
      const input = form.querySelector(`input[name="${q.id}"][value="${Number(it.answers[q.id])}"]`);
      if (!input) continue;
      const label = form.querySelector(`label[for="${input.id}"]`);
      if (label) label.classList.add('q-was-opt');
      const slide = input.closest('.q-slide'), opt = q.options.find((o) => o.value === Number(it.answers[q.id]));
      const p = document.createElement('p'); p.className = 'q-was';
      p.textContent = `Your test of ${day(it.savedAt)}: ${opt ? opt.label : it.answers[q.id]}`;
      (slide.querySelector('.q-card') || slide).append(p);
    }
  }
  const open = (on) => { panel.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) date.focus(); else btn.focus(); };
  btn.addEventListener('click', () => open(panel.hidden));
  $('quizOptsDone').addEventListener('click', () => open(false));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); open(false); } });
  date.addEventListener('change', show);
  panel.addEventListener('change', (e) => { if (e.target.name === 'quizShow') show(); });

  return {
    // Signed in, with the person's saved tests; signed out, the options go.
    setItems(list) { items = list || []; wrap.hidden = false; show(); },
    signedOut() { items = []; wrap.hidden = true; panel.hidden = true; date.value = today(); panel.querySelector('input[value="none"]').checked = true; show(); },
    // The time to save the result under: now for today, midday UTC on another day; null if the date is not valid.
    // A past day is saved at local noon, so it reads back as that day anywhere (review MKS-5: noon UTC is the next day
    // from UTC+12).
    savedAt() { const v = date.value; if (!validDay(v)) return null; if (v === today()) return new Date().toISOString(); const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d, 12).toISOString(); },
    dateLabel() { const v = date.value; return v === today() ? '' : day(`${v}T12:00:00`); },
    refresh(list) { if (list) items = list; show(); },
  };
}
