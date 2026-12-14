// My scores: the person's saved Short Knee Scores, read from the "My Knee Score results" spreadsheet in their own
// Google Drive through the template's drive-store.mjs (unchanged copy). Nothing goes to this site. Bar heights and
// widths are set through element.style, which the page's CSP allows (no style attributes).
import { questions } from './short-knee-score.mjs';
import { scoreOf, bandOf } from './score.mjs';
import { errorText, enabled, openStore, connect, newestFirst, resume, signOut } from './mks-store.mjs';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

if (enabled()) start();
else $('msSignin').hidden = true;

async function start() {
  $('msOff').hidden = true;
  const go = $('msGo'), msg = $('msMsg'), label = go.textContent;
  const store = await openStore();
  if (!store) { $('msSignin').hidden = true; $('msOff').hidden = false; return; }
  $('msOut').addEventListener('click', () => {
    signOut(store).then(() => {
      $('msView').hidden = true; $('msSignin').hidden = false; go.disabled = false; go.textContent = label;
      msg.textContent = 'Signed out. Your scores stay in your Google Drive.';
    });
  });
  // Signed in earlier in this tab (for example on the test page): show the scores with no pop-up.
  resume(store).then(async (me) => {
    if (!me) return;
    try { render(me, await store.history()); } catch { /* the button still works */ }
  });
  go.addEventListener('click', () => {
    go.disabled = true; msg.textContent = '';
    connect(store).then(async (me) => {
      msg.textContent = 'Reading your saved scores...';
      const items = await store.history();
      render(me, items);
    }).catch((err) => {
      go.disabled = false;
      go.textContent = err && err.code === 'popup_blocked' ? 'Continue with Google' : label;
      msg.textContent = errorText(err);
    });
  });
}

function render(me, items) {
  $('msSignin').hidden = true; $('msView').hidden = false;
  $('msWho').textContent = `Signed in with Google${me.name ? ` as ${me.name}` : ''}. Read from the "My Knee Score results" spreadsheet in your own Google Drive.`;
  if (!items.length) { $('msEmpty').hidden = false; return; }
  $('msHave').hidden = false;
  const rows = newestFirst(items).map((r) => ({ r, score: scoreOf(r.answers) }));
  const [latest, prev] = rows;
  const band = bandOf(latest.score);
  $('msScore').textContent = latest.score;
  $('msBand').textContent = band.name;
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
  $('msBars').replaceChildren(...questions.map((q) => {
    const pct = Math.round(Number(latest.r.answers[q.id]) * 10);
    const b = el('div', 'ms-bar'); const t = el('span', 't'); const fill = el('i'); fill.style.width = pct + '%'; t.append(fill);
    b.append(el('span', '', q.topic), el('b', '', String(pct)), t);
    return b;
  }));
}

function changeText(d) { return d > 0 ? `Up ${d}` : d < 0 ? `Down ${-d}` : 'No change'; }
