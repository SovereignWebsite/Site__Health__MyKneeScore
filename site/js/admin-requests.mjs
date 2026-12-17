// /admin/requests.html: shows the request timings that mks-timings.mjs kept on this device, one visit at a time.
import { readTimings, clearTimings } from './mks-timings.mjs';
import { debugOn, setDebug } from './mks-debug.mjs';
import { stepOf, kindOf } from './mks-steps.mjs';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const when = (run) => new Date(run).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });

function runs(list) {
  const by = new Map();
  for (const e of list) { if (!by.has(e.run)) by.set(e.run, []); by.get(e.run).push(e); }
  // Only visits that talked to Google or showed a loading step; this page's own visit is left out.
  return [...by.entries()].filter(([, es]) => es.some((e) => e.page !== location.pathname)).sort((a, b) => b[0] - a[0]);
}

function draw() {
  const all = runs(readTimings()), sel = $('rqRun'), keep = sel.value;
  sel.replaceChildren(...all.map(([run, es]) => { const o = el('option', null, `${when(run)} · ${es[0].page}`); o.value = String(run); return o; }));
  if (keep && all.some(([r]) => String(r) === keep)) sel.value = keep;
  const chart = $('rqChart'), kinds = $('rqKinds');
  if (!all.length) { chart.replaceChildren(el('p', 'rq-empty', 'Nothing kept yet. Open My area, then come back.')); kinds.replaceChildren(); $('rqSummary').textContent = ''; return; }
  const es = all.find(([r]) => String(r) === sel.value)[1].slice().sort((a, b) => a.start - b.start);
  const end = Math.max(1, ...es.map((e) => e.start + (e.dur || 0)));
  const reqs = es.filter((e) => e.kind === 'request'), shown = es.find((e) => e.kind === 'step' && e.name === 'shown');
  const slow = reqs.reduce((m, e) => (e.dur > (m ? m.dur : -1) ? e : m), null);
  $('rqSummary').textContent = `${reqs.length} requests to Google. ` + (shown ? `Scores shown at ${shown.start} ms. ` : 'Scores were not shown in this visit. ')
    + (slow ? `Longest: ${slow.host}${slow.path}, ${slow.dur} ms.` : '');
  chart.replaceChildren(...es.map((e) => {
    const row = el('div', `rq-row rq-${e.kind}` + (e.kind === 'request' ? ` rq-k-${kindOf(stepOf(e.host, e.path, ''))}` : '')); row.setAttribute('role', 'listitem');
    const name = e.kind === 'step' ? `Step: ${e.name}` : `${stepOf(e.host, e.path, '')} · ${e.host}${e.path}` + (e.status ? ` (${e.status})` : '');
    const label = el('span', 'rq-name', name); label.title = name;
    const track = el('span', 'rq-track'), bar = el('span', 'rq-bar');
    bar.style.left = `${(e.start / end) * 100}%`;
    bar.style.width = e.kind === 'step' ? '2px' : `${Math.max(0.4, ((e.dur || 0) / end) * 100)}%`;
    track.append(bar);
    row.append(label, track, el('span', 'rq-ms', e.kind === 'step' ? `at ${e.start}` : `${e.dur} ms`));
    return row;
  }));
  const by = new Map();
  for (const e of reqs) { const k = `${stepOf(e.host, e.path, '')} · ${e.host}${e.path}`, v = by.get(k) || { n: 0, t: 0, max: 0 }; v.n++; v.t += e.dur; v.max = Math.max(v.max, e.dur); by.set(k, v); }
  kinds.replaceChildren(...[...by.entries()].sort((a, b) => b[1].t - a[1].t).map(([k, v]) => {
    const tr = el('tr'); tr.append(el('td', null, k), el('td', null, String(v.n)), el('td', null, String(v.t)), el('td', null, String(v.max))); return tr;
  }));
}

$('rqRun').addEventListener('change', draw);
$('rqRefresh').addEventListener('click', draw);
$('rqClear').addEventListener('click', () => { clearTimings(); draw(); });
$('rqSave').addEventListener('click', () => {
  const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(readTimings(), null, 1)], { type: 'application/json' }));
  a.download = 'mykneescore-requests.json'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
const dbg = $('rqDebug');
const showDebug = () => { const on = debugOn(); dbg.textContent = `Debug mode: ${on ? 'on' : 'off'}`; dbg.setAttribute('aria-pressed', String(on)); };
dbg.addEventListener('click', () => { setDebug(!debugOn()); showDebug(); });
showDebug();
draw();
