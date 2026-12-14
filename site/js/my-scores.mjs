// My area: the person's saved Short Knee Scores, read from the "My Knee Score results" spreadsheet in their own Google
// Drive through the template API (site/api/v0/v0.1). Nothing goes to this site. Views: overview (what is going on,
// latest score, trend), every result, breakdown, raw data (with a CSV download made in the browser) and a printable
// report. Heights and widths are set through element.style, which the page's CSP allows (no style attributes).
import { questions } from './short-knee-score.mjs';
import { scoreOf, bandOf } from './score.mjs';
import { errorText, enabled, openStore, connect, newestFirst, resume, signOut, showAccount } from './mks-store.mjs';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const addDays = (iso, n) => new Date(new Date(iso).getTime() + n * 86400000).toISOString();
let rowsNow = [];

if (enabled()) start();
else { $('msSignin').hidden = true; $('msOff').hidden = false; }

async function start() {
  const go = $('msGo'), msg = $('msMsg'), label = go.textContent;
  const store = await openStore();
  if (!store) { $('msSignin').hidden = true; $('msOff').hidden = false; return; }
  showAccount(null);
  const signIn = () => {
    go.disabled = true; msg.textContent = '';
    connect(store).then(async (me) => {
      showAccount(me);
      msg.textContent = 'Reading your saved scores...';
      render(me, await store.history());
    }).catch((err) => {
      go.disabled = false;
      go.textContent = err && err.code === 'popup_blocked' ? 'Continue with Google' : label;
      msg.textContent = errorText(err);
    });
  };
  go.addEventListener('click', signIn);
  // The account control: signed out, it signs in here; signed in, it is this page.
  $('account').addEventListener('click', (e) => { if (!$('msView').hidden) return; e.preventDefault(); signIn(); });
  $('msOut').addEventListener('click', () => {
    signOut(store).then(() => {
      showAccount(null);
      $('msView').hidden = true; $('msSignin').hidden = false; go.disabled = false; go.textContent = label;
      msg.textContent = 'Signed out. Your scores stay in your Google Drive.';
    });
  });
  $('msPrint').addEventListener('click', () => window.print());
  $('msCsv').addEventListener('click', downloadCsv);
  tabs();
  // Signed in earlier in this tab (for example on the test page): show the scores with no pop-up.
  resume(store).then(async (me) => {
    if (!me) return;
    showAccount(me);
    try { render(me, await store.history()); } catch { /* the button still works */ }
  });
}

function tabs() {
  const list = [...document.querySelectorAll('.ms-tabs [role="tab"]')];
  const select = (t) => {
    for (const x of list) {
      const on = x === t;
      x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
      $(x.getAttribute('aria-controls')).hidden = !on;
    }
  };
  list.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (k === undefined) return;
      const n = list[(i + k + list.length) % list.length]; select(n); n.focus(); e.preventDefault();
    });
  });
}

function render(me, items) {
  $('msSignin').hidden = true; $('msView').hidden = false;
  const rows = newestFirst(items).map((r) => ({ r, score: scoreOf(r.answers) }));
  rowsNow = rows;
  facts(me, rows);
  if (!rows.length) { $('msEmpty').hidden = false; $('msHave').hidden = true; return; }
  $('msEmpty').hidden = true; $('msHave').hidden = false;
  const [latest, prev] = rows;
  $('msScore').textContent = latest.score;
  $('msBand').textContent = bandOf(latest.score).name;
  $('msChange').textContent = prev ? changeText(latest.score - prev.score) + ` since ${day(prev.r.savedAt)}` : `Saved ${day(latest.r.savedAt)}. Your first saved score.`;

  // The trend: oldest to newest, up to the last 24.
  const chart = $('msChart');
  const series = rows.slice(0, 24).reverse();
  chart.setAttribute('aria-label', 'Scores over time: ' + series.map((x) => `${day(x.r.savedAt)} ${x.score}`).join(', '));
  chart.replaceChildren(...series.map((x) => {
    const col = el('div', 'ms-col'); const bar = el('i', 'ms-' + bandOf(x.score).level);
    bar.style.height = Math.max(2, x.score) + '%';
    col.append(el('b', '', String(x.score)), bar, el('span', '', new Date(x.r.savedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })));
    return col;
  }));

  $('msRows').replaceChildren(...rows.map((x, i) => {
    const tr = el('tr'); const older = rows[i + 1];
    tr.append(el('td', '', day(x.r.savedAt)), el('td', '', String(x.score)), el('td', '', bandOf(x.score).name), el('td', '', older ? changeText(x.score - older.score) : 'First'));
    return tr;
  }));

  // Latest breakdown: each topic as the page shows it, round(answer x 10) out of 100.
  $('msBreakdownWhen').textContent = `From your result of ${day(latest.r.savedAt)}.`;
  $('msBars').replaceChildren(...questions.map((q) => {
    const pct = Math.round(Number(latest.r.answers[q.id]) * 10);
    const b = el('div', 'ms-bar'); const t = el('span', 't'); const fill = el('i'); fill.style.width = pct + '%'; t.append(fill);
    b.append(el('span', '', q.topic), el('b', '', String(pct)), t);
    return b;
  }));

  raw(rows);
}

function facts(me, rows) {
  const li = (strong, text) => { const x = el('li'); x.append(el('b', '', strong + ' '), document.createTextNode(text)); return x; };
  const f = [li('Signed in:', `with Google${me && me.name ? ` as ${me.name}` : ''}${me && me.email ? ` (${me.email})` : ''}, kept in this tab for up to an hour.`),
    li('Your data:', 'the "My Knee Score results" spreadsheet in your own Google Drive; each answer encrypted.')];
  if (rows.length) {
    const last = rows[0].r.savedAt, first = rows[rows.length - 1].r.savedAt;
    f.push(li('Saved results:', `${rows.length}${rows.length > 1 ? `, from ${day(first)} to ${day(last)}` : `, on ${day(last)}`}.`));
    const from = addDays(last, 14), to = addDays(last, 28), now = new Date().toISOString();
    f.push(li('Next test:', now > to ? `due: your last result was ${day(last)}, and the site suggests retesting every two to four weeks.` : `between ${day(from)} and ${day(to)}, two to four weeks after your last result.`));
  } else f.push(li('Saved results:', 'none yet.'));
  $('msFacts').replaceChildren(...f);
}

// Raw data: every row with its id, time and label, and each answer's value and wording.
function raw(rows) {
  const table = $('msRaw');
  const head = el('thead'); const hr = el('tr');
  ['Saved (UTC)', 'Score', ...questions.map((q) => q.topic)].forEach((h) => { const th = el('th', '', h); th.scope = 'col'; hr.append(th); });
  head.append(hr);
  const body = el('tbody');
  for (const x of rows) {
    const tr = el('tr');
    tr.append(el('td', '', x.r.savedAt.replace('T', ' ').replace(/\.\d+Z$/, 'Z')), el('td', '', String(x.score)));
    for (const q of questions) {
      const v = x.r.answers[q.id]; const opt = q.options.find((o) => o.value === Number(v));
      const td = el('td'); td.append(el('b', '', String(v)), el('span', 'ms-ans', opt ? opt.label : '')); tr.append(td);
    }
    body.append(tr);
  }
  table.replaceChildren(head, body);
}

function downloadCsv() {
  // Quoted, and a value that a spreadsheet would read as a formula (=, +, -, @, tab, CR) gets a leading ' (OWASP CSV
  // injection); the label and id come from the person's spreadsheet, which anyone it is shared with could edit.
  const q = (v) => { let t = String(v); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
  const lines = [['response_id', 'saved_at', 'label', 'score', ...questions.map((x) => x.id)].map(q).join(',')];
  for (const x of rowsNow.slice().reverse()) lines.push([x.r.id, x.r.savedAt, x.r.label, x.score, ...questions.map((k) => x.r.answers[k.id])].map(q).join(','));
  const url = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/csv' }));
  const a = el('a'); a.href = url; a.download = 'my-knee-score-results.csv'; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function changeText(d) { return d > 0 ? `Up ${d}` : d < 0 ? `Down ${-d}` : 'No change'; }
