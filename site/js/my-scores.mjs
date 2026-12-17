// My area: the person's saved Short Knee Scores, read from the "My Knee Score results" spreadsheet in their own Google
// Drive through the template API (site/api/v0/v0.8). Nothing goes to this site. Laid out to cl-1.design's proposal
// (Site__Agent__Design 87f847c, jobs/mykneescore-my-area/spec.md; Dinis, 14 Dec 2026: "too much stuff on it ... work
// with design on it"): the latest score first, with its trend over time and the next test; then one list of results
// (a row opens its report); then, folded, how each area changed and the person's data (facts, CSV, raw table, sign out).
// Heights and widths are set through element.style, which the page's CSP allows (no style attributes).
import { questions } from './short-knee-score.mjs';
import { mark, startTimings } from './mks-timings.mjs';
import { obs, bucket } from './obs.mjs';
startTimings();
import { scoreOf, bandOf, BANDS } from './score.mjs';
import { openPaper, listPaper, savePaper, removePaper } from './paper.mjs';
import { PROFILE_LABEL, openProfile, readProfile, saveProfileAndTidy, clearProfile, profileText } from './profile.mjs';
import { debugLog } from './mks-debug.mjs';
import { signedHint, resumeError, LABEL, errorText, enabled, openStore, connect, newestFirst, resume, signOut, showAccount, accountTap, accountMenuClose } from './mks-store.mjs';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const addDays = (iso, n) => new Date(new Date(iso).getTime() + n * 86400000).toISOString();
let profileLoading = Promise.resolve(), paperSheet = null, paperFor = null, paperProblem = '';
// The score of a row: worked out from its answers, or typed in from a paper test (API v0.8 typed results).
const scoreOfRow = (r) => (r.typed ? r.score : scoreOf(r.answers));
// Every result: the main sheet's checks and the paper scores (a further sheet). API v0.8 runs one Google operation at
// a time, and each further sheet opens the store again (about 12 calls for the paper sheet, 18 for the profile), so
// on load My area shows the main results first, then adds the paper scores, then reads the profile (Dinis, 15 Dec
// 2026: "it's taking quite a while to open").
async function readMain() {
  const t0 = performance.now();
  const items = await storeNow.history();
  obs('drive.read', bucket(performance.now() - t0));
  return items;
}
async function withPaper(me, items) {
  if (paperFor !== me) { paperFor = me; paperSheet = null; }
  // A paper sheet that cannot be read is said beside the list, never hidden (review MKS-8).
  paperProblem = '';
  if (paperSheet === false) { paperProblem = 'Your scores typed in from paper could not be opened, so they are not shown. Reload the page to try again.'; return items; }
  try { if (!paperSheet) paperSheet = openPaper(storeNow); }
  catch { paperSheet = false; paperProblem = 'Your scores typed in from paper could not be opened, so they are not shown. Reload the page to try again.'; return items; }
  try { return items.concat(await listPaper(paperSheet)); }
  catch (err) { paperProblem = `Your scores typed in from paper could not be read, so they are not shown: ${errorText(err)}`; return items; }
}
async function readAll(me) { return withPaper(me, await readMain()); }
// What is on screen now, split: the main sheet's results and the paper scores. After a save or a delete the list is
// rebuilt from these and what was just written, not read from Drive again (about 25 Google calls fewer each time;
// Dinis, 17 Dec 2026: "we really need to fix this"). A reload still reads everything.
const mainOnScreen = () => rowsNow.filter((x) => !x.r.typed).map((x) => x.r);
const paperOnScreen = () => rowsNow.filter((x) => x.r.typed).map((x) => x.r);
// API v0.8 runs one Google operation at a time and refuses a second with code 'busy'. Before a save, a delete or a
// profile change, wait for the paper and profile reads My area starts after showing the results, saying so, instead
// of being refused (Dinis's picture, 17 Dec 2026: "Still working on the last request" with no end in sight).
async function whenFree(msg) {
  let done = false;
  const reads = Promise.allSettled([paperDone, profileLoading]).then(() => { done = true; });
  await Promise.resolve();
  if (!done) { msg.textContent = 'Waiting for your paper scores and profile to finish loading from Google Drive...'; await reads; }
}
// Anything else still running (a kept sign-in being taken back): try again for up to 10 s before saying busy.
async function whenNotBusy(fn) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (err) { if (err?.code !== 'busy' || i >= 20) throw err; await new Promise((r) => setTimeout(r, 500)); }
  }
}
// The profile is read only once the paper scores are in, as the store takes one operation at a time.
let paperDone = Promise.resolve();
let rowsNow = [], storeNow = null, meNow = null, profileSheet = null, profileNow = null, profileFor = null;


// The loading card (as the health check template's visit-loading card): every step listed from the start, each
// marked done, now or next, with what is happening and why. While it shows, the sign-in button is hidden: nothing to
// click that would not make sense (Dinis, 14 Dec 2026: "make sure that the UX is always up to date to what's going on").
const RESUME_STEPS = [['Signing you in', 'Taking back the sign-in kept in this browser. No pop-up.', 'Still waiting for Google. Check you are online, or reload the page.'],
  ['Opening your spreadsheet in Google Drive', 'Finding your "My Knee Score results" spreadsheet and its key.', 'Still waiting for Google Drive. Check you are online, or reload the page.'],
  ['Unlocking your results', 'Decrypting your results here, in your browser.', 'Still reading from Google Drive. Check you are online, or reload the page.']];
const SIGNIN_STEPS = [["Waiting for Google's window", "Choose your account and allow access in Google's window.", "Google's window may be behind this one, or blocked: look for it, or tap Sign in with Google again."], RESUME_STEPS[1], RESUME_STEPS[2]];
let slowTimer = null;
function loading(steps, at) {
  clearTimeout(slowTimer);
  mark(steps === null ? 'shown' : steps[at][0]);
  if (steps === null) { $('msLoading').hidden = true; return; }
  // After 10 s on one step, the hint says what to do (cl-1.design's spec, section 4).
  slowTimer = setTimeout(() => { $('msLoadHint').textContent = steps[at][2]; }, 10000);
  $('msSignin').hidden = true; $('msLoading').hidden = false;
  $('msLoadNow').textContent = `Step ${at + 1} of ${steps.length}: ${steps[at][0]}...`;
  $('msLoadHint').textContent = steps[at][1];
  $('msLoadBar').max = steps.length; $('msLoadBar').value = at;
  $('msLoadSteps').replaceChildren(...steps.map(([name], i) => { const li = el('li', '', name); li.dataset.state = i < at ? 'done' : i === at ? 'now' : 'next'; return li; }));
}
function showSignin(text) {
  loading(null);
  $('msView').hidden = true; $('msSignin').hidden = false;
  $('msGo').disabled = false; $('msMsg').textContent = text || '';
}

async function start() {
  const go = $('msGo'), msg = $('msMsg'), label = go.textContent;
  // Signed in here earlier: the steps show at once, before Google's script has even loaded.
  const hinted = signedHint.active();
  if (hinted) { showAccount('pending'); loading(RESUME_STEPS, 0); }
  const store = await openStore();
  if (!store) { loading(null); $('msSignin').hidden = true; $('msOff').hidden = false; return; }
  storeNow = store;
  if (!hinted) showAccount(null);
  const read = async (me, steps) => {
    loading(steps, 2);
    showAccount(me);
    try {
      const main = await readMain();
      let finish; paperDone = new Promise((r) => { finish = r; });
      paperProblem = 'Loading your scores typed in from paper...';
      render(me, main); loading(null);
      try { const all = await withPaper(me, main); if (meNow === me) render(me, all); } finally { finish(); }
      if (location.hash === '#profile') profileLoading.then(() => { if (meNow) openProfileDialog(); });
    }
    catch (err) { showSignin(`You are signed in, but your scores could not be read: ${errorText(err)} Continue with Google to try again.`); }
  };
  const signIn = () => {
    go.disabled = true; msg.textContent = '';
    connect(store, (n) => loading(SIGNIN_STEPS, n)).then((me) => read(me, SIGNIN_STEPS)).catch((err) => {
      go.textContent = err && err.code === 'popup_blocked' ? 'Continue with Google' : label;
      showSignin(errorText(err));
    });
  };
  go.addEventListener('click', signIn);
  // The account control: signed out, it signs in here; signed in, it is this page.
  $('account').addEventListener('click', (e) => { if (accountTap(e) || !$('msView').hidden) return; e.preventDefault(); signIn(); });
  const out = () => {
    signOut(store).then(() => {
      meNow = null; rowsNow = []; profileSheet = null; profileNow = null; profileFor = null;
      for (const d of [$('msReport'), $('msEdit'), $('msProfile')]) if (d.open) d.close();
      showAccount(null); go.textContent = label;
      showSignin('Signed out. Your scores stay in your Google Drive.');
    });
  };
  $('accountOut').addEventListener('click', out);
  $('msOut').addEventListener('click', out);
  $('msCsv').addEventListener('click', downloadCsv);
  $('msRawToggle').addEventListener('click', () => {
    const show = $('msRawWrap').hidden;
    $('msRawWrap').hidden = !show; $('msRawToggle').setAttribute('aria-expanded', String(show));
    $('msRawToggle').textContent = show ? 'Hide the raw table' : 'Show the raw table';
  });
  dialogs();
  // Signed in earlier in this browser (for example on the test page): show the scores with no pop-up.
  // With no note, the check runs quietly behind the sign-in button and the card shows only once Drive is opening.
  resume(store, (n) => { if (hinted || n > 0) loading(RESUME_STEPS, n); }).then(async (me) => {
    if (!me) {
      showAccount(null);
      if (hinted || resumeError) showSignin(resumeError ? `Your kept sign-in could not open your scores: ${errorText(resumeError)} Continue with Google to sign in again.` : 'Your earlier sign-in has ended. Continue with Google to sign in again.');
      return;
    }
    // A read that fails is said, never hidden: the button signs in again.
    await read(me, RESUME_STEPS);
  });
}

// "Good, 70 to 84" from the page's own band "Good (70–84)".
const bandWords = (score) => bandOf(score).name.replace(/\s*\((\d+)–(\d+)\)/, ', $1 to $2');
const bandShort = (score) => bandOf(score).name.replace(/\s*\(.*$/, '');

function render(me, items) {
  debugLog('My area: your results after decryption', items);
  if (me !== meNow) { profileSheet = null; profileNow = null; }
  meNow = me;
  if (profileFor !== me) { profileFor = me; profileLoading = paperDone.then(() => loadProfile(me)); } // once per person (review MKS-2), after the paper scores
  $('msSignin').hidden = true; $('msView').hidden = false;
  const rows = newestFirst(items).map((r) => ({ r, score: scoreOfRow(r) }));
  rowsNow = rows;
  // Set before the empty card, outside the results, so someone whose only results are paper scores sees it (MKS-11).
  $('msPaperMsg').textContent = paperProblem; $('msPaperMsg').hidden = !paperProblem;
  facts(me, rows);
  if (!rows.length) { $('msEmpty').hidden = false; $('msHave').hidden = true; return; }
  $('msEmpty').hidden = true; $('msHave').hidden = false;
  const [latest, prev] = rows;
  $('msLatestWhen').textContent = `Latest score · ${day(latest.r.savedAt)}`;
  $('msScore').textContent = latest.score;
  $('msBand').textContent = bandWords(latest.score);
  $('msChange').textContent = prev ? ` · ${changeText(latest.score - prev.score)} since ${new Date(prev.r.savedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ' · Your first saved score';
  trend(rows);
  next(latest);
  $('msNext').hidden = rows.length < 2; // one result: the trend box already says when to retest
  list(rows);
  const answered = rows.filter((x) => !x.r.typed);
  $('msAreas').hidden = !answered.length; // typed scores have no areas
  if (answered.length) areas(answered[0], answered[1]);
  raw(rows);
}

// The next test: two to four weeks after the last.
function next(latest) {
  const from = new Date(addDays(latest.r.savedAt, 14)), to = new Date(addDays(latest.r.savedAt, 28)), now = new Date();
  const short = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  $('msNext').textContent = now >= from
    ? `Due now: your last test was ${day(latest.r.savedAt)}, and retesting every two to four weeks shows the trend.`
    : `Next test from ${short(from)}, two to four weeks after your last.`;
  void to;
}

// The trend: a line over real time (dates spaced by days), the bands as soft stripes named in words, each point with
// its number, and the next-test window shaded ahead of the last point. No red or green marks: the words carry the
// meaning. One result is not a trend: a line says when to retest instead. At most the last twelve results.
const SVG = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs, text) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}
function trend(rows) {
  const box = $('msTrend');
  if (rows.length < 2) {
    box.replaceChildren(el('p', 'ms-trend-one', `Retest from ${new Date(addDays(rows[0].r.savedAt, 14)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} to see your trend.`));
    return;
  }
  const series = rows.slice(0, 12).reverse();
  // Drawn at the width it is shown, so its text stays 12 px on a phone (cl-1.design's review of deea224); a phone
  // drops the 0 and 100 labels.
  const W = Math.max(260, Math.round(box.clientWidth || 320)), narrow = W < 420;
  // Band names sit in their own gutter at the right, so they never meet a point or its value.
  const H = narrow ? 170 : 200, L = narrow ? 6 : 34, G = narrow ? 92 : 100, R = 4, T = 18, B = 26;
  const ts = series.map((p) => new Date(p.r.savedAt).getTime());
  const t0 = ts[0], tLast = ts[ts.length - 1];
  // Over a year apart (an old paper score, say), real time would crowd the recent points together, so the points
  // are spaced evenly instead and the chart says so.
  const even = tLast - t0 > 365 * 86400000;
  const PW = W - L - G - R, step = PW / (series.length + 0.5);
  const t1 = tLast + 28 * 86400000;
  const xi = (i) => even ? L + step * (i + 0.25) : L + (ts[i] - t0) / (t1 - t0) * PW;
  const nextX = even ? L + step * (series.length - 0.25) : L + (tLast + 14 * 86400000 - t0) / (t1 - t0) * PW;
  const y = (v) => T + (100 - v) / 100 * (H - T - B);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ms-tr', role: 'img',
    'aria-label': 'Your scores over time' + (even ? ' (evenly spaced)' : '') + ': ' + series.map((p) => `${day(p.r.savedAt)} ${p.score}`).join(', ') });
  BANDS.forEach((b, i) => {
    const top = i === 0 ? 100 : BANDS[i - 1].min - 1, bottom = b.min;
    svg.append(svgEl('rect', { x: L, y: y(top + (i === 0 ? 0 : 1)), width: W - L - R, height: y(bottom) - y(top + (i === 0 ? 0 : 1)), class: `ms-tr-band ms-tr-band${i % 2}` }));
    if (y(bottom) - y(top) > 11) svg.append(svgEl('text', { x: W - R - 2, y: y(top) + 10, class: 'ms-tr-bandname', 'text-anchor': 'end' }, b.name.replace(/\s*\(.*$/, '')));
  });
  svg.append(svgEl('rect', { x: nextX, y: T, width: L + PW - nextX, height: H - T - B, class: 'ms-tr-next' }));
  svg.append(svgEl('text', { x: (nextX + L + PW) / 2, y: H - B - 4, class: 'ms-tr-nextname', 'text-anchor': 'middle' }, 'next'));
  if (!narrow) for (const v of [0, 100]) svg.append(svgEl('text', { x: L - 4, y: y(v) + 3, class: 'ms-tr-axis', 'text-anchor': 'end' }, String(v)));
  svg.append(svgEl('polyline', { points: series.map((p, i) => `${xi(i)},${y(p.score)}`).join(' '), class: 'ms-tr-line' }));
  series.forEach((p, i) => {
    const px = xi(i), py = y(p.score);
    svg.append(svgEl('circle', { cx: px, cy: py, r: 3.5, class: 'ms-tr-dot' }));
    svg.append(svgEl('text', { x: px, y: py - 7, class: 'ms-tr-val', 'text-anchor': 'middle' }, String(p.score)));
  });
  const short = (t) => new Date(t).toLocaleDateString('en-GB', even ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
  svg.append(svgEl('text', { x: L, y: H - 6, class: 'ms-tr-axis' }, short(t0)));
  svg.append(svgEl('text', { x: xi(series.length - 1), y: H - 6, class: 'ms-tr-axis', 'text-anchor': 'middle' }, short(tLast)));
  box.replaceChildren(svg);
  if (even) box.append(el('p', 'ms-trend-note', 'Points are evenly spaced: your scores span more than a year.'));
}
// Redrawn when the width changes (a phone turned, a window resized).
let trendWidth = 0;
window.addEventListener('resize', () => {
  const w = Math.round($('msTrend').clientWidth);
  if (rowsNow.length > 1 && w && Math.abs(w - trendWidth) > 24) { trendWidth = w; trend(rowsNow); }
});

// Your results: one list, newest first; a row opens the report (Edit is in the report).
function list(rows) {
  $('msList').replaceChildren(...rows.map((x, i) => {
    const older = rows[i + 1], li = el('li');
    const b = el('button', 'ms-row'); b.type = 'button';
    const text = el('span', 'ms-row-text');
    text.append(el('strong', '', day(x.r.savedAt)), el('span', 'ms-row-sub', `${bandShort(x.score)} · ${older ? changeText(x.score - older.score) : 'First'}${x.r.typed ? ' · typed from paper' : ''}`));
    b.append(text, el('span', 'ms-row-score', String(x.score)), el('span', 'ms-row-go', '›'));
    b.setAttribute('aria-label', `${day(x.r.savedAt)}: ${x.score} out of 100, ${bandShort(x.score)}. Open the report`);
    b.addEventListener('click', () => openReport(x.r));
    li.append(b);
    return li;
  }));
}

// How your areas have changed: each topic, the latest result against the one before (round(answer x 10) of 100).
function areas(latest, prev) {
  $('msAreasWhen').textContent = prev
    ? `Your ${day(latest.r.savedAt)} result against ${day(prev.r.savedAt)}. Higher is healthier.`
    : `Your ${day(latest.r.savedAt)} result. Retest to compare. Higher is healthier.`;
  $('msBars').replaceChildren(...questions.map((q) => {
    const now = Math.round(Number(latest.r.answers[q.id]) * 10), before = prev ? Math.round(Number(prev.r.answers[q.id]) * 10) : null;
    const row = el('div', 'ms-pair');
    const nums = el('span', 'ms-pair-nums', before === null ? String(now) : `${before} → ${now}`);
    row.append(el('span', 'ms-pair-name', q.topic), nums);
    const bars = el('span', 'ms-pair-bars');
    if (before !== null) { const t = el('span', 't t-before'); const f = el('i'); f.style.width = before + '%'; t.append(f); bars.append(t); }
    const t = el('span', 't'); const f = el('i'); f.style.width = now + '%'; t.append(f); bars.append(t);
    row.append(bars);
    return row;
  }));
}

// Your data: the facts as one short block, and the profile line.
function facts(me, rows) {
  const parts = [`Signed in with Google${me && me.name ? ` as ${me.name}` : ''}${me && me.email ? ` (${me.email})` : ''}, for up to an hour on this browser (sign out on a shared computer).`,
    'Your results are in the "My Knee Score results" spreadsheet in your own Google Drive, each answer encrypted.'];
  if (rows.length) {
    const last = rows[0].r.savedAt, first = rows[rows.length - 1].r.savedAt;
    parts.push(`${rows.length} saved${rows.length > 1 ? `, ${day(first)} to ${day(last)}` : `, on ${day(last)}`}.`);
  } else parts.push('None saved yet.');
  $('msFacts').textContent = parts.join(' ');
  const pt = profileText(profileNow);
  const line = $('msProfileLine');
  const edit = el('button', 'ms-link', pt ? 'Edit' : 'Fill it in'); edit.type = 'button'; edit.addEventListener('click', openProfileDialog);
  const note = profileNow?.answers?.note;
  line.replaceChildren(el('b', '', 'Your profile: '), document.createTextNode(pt || note ? `${pt ? `${pt}. ` : ''}${note ? `Note: ${note} ` : ''}` : 'not filled in (optional). '), edit);
  $('msWho').textContent = pt; $('msWho').hidden = !pt;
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
    if (x.r.typed) { const td = el('td', '', `Typed from paper${x.r.note ? `: ${x.r.note}` : ''}`); td.colSpan = questions.length; tr.append(td); body.append(tr); continue; }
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
  const lines = [['response_id', 'saved_at', 'label', 'score', 'source', ...questions.map((x) => x.id)].map(q).join(',')];
  for (const x of rowsNow.slice().reverse()) lines.push([x.r.id, x.r.savedAt, x.r.label, x.score, x.r.typed ? 'typed from paper' : 'answered', ...questions.map((k) => (x.r.typed ? '' : x.r.answers[k.id]))].map(q).join(','));
  const url = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/csv' }));
  const a = el('a'); a.href = url; a.download = 'my-knee-score-results.csv'; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function changeText(d) { return d > 0 ? `Up ${d}` : d < 0 ? `Down ${-d}` : 'No change'; }

// The report of one saved result, as the test shows it at the end (dial, band, advice, breakdown), with the answers.
let reportOf = null;
function openReport(r) {
  reportOf = r;
  const score = scoreOfRow(r), band = bandOf(score);
  $('msReportTyped').hidden = !r.typed; $('msReportBreakdown').hidden = Boolean(r.typed); $('msReportAnswersWrap').hidden = Boolean(r.typed);
  $('msReportTyped').textContent = r.typed ? `Typed in from a paper test; no answers are kept for it.${r.note ? ` Note: ${r.note}` : ''}` : '';
  $('msReportWhen').textContent = `Taken on ${new Date(r.savedAt).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`;
  $('msReportScore').textContent = score;
  const who = profileText(profileNow);
  $('msReportWho').textContent = who; $('msReportWho').hidden = !who;
  $('msDialFill').style.strokeDasharray = `${score} 200`;
  $('msDialFill').style.strokeOpacity = score > 0 ? '1' : '0';
  $('msReportBand').textContent = band.name;
  $('msReportAdvice').textContent = band.advice;
  $('msReportScan').hidden = score >= 60;
  if (!r.typed) $('msReportCats').replaceChildren(...questions.map((q) => {
    const pct = Math.round(Number(r.answers[q.id]) * 10);
    const c = el('div', 'ms-cat'); const t = el('span', 't'); const f = el('i'); f.style.width = pct + '%'; t.append(f);
    c.append(el('span', '', q.topic), el('b', '', String(pct)), t);
    return c;
  }));
  if (!r.typed) $('msReportAnswers').replaceChildren(...questions.map((q) => {
    const opt = q.options.find((o) => o.value === Number(r.answers[q.id]));
    const tr = el('tr'); tr.append(el('td', '', q.text), el('td', '', opt ? opt.label : String(r.answers[q.id]))); return tr;
  }));
  $('msReport').showModal();
  $('msReportTitle').focus();
}

// Edit a saved result (its answers and date), or add a past one. The template API keeps each saved check as it was
// saved, so an edit saves the changed result as a new row first and then deletes the old row: if the delete fails,
// nothing is lost and the person is told to delete the old one.
let editing = null;
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function editAnswers() {
  const a = {};
  for (const q of questions) {
    const x = $('msEditForm').querySelector(`input[name="e-${q.id}"]:checked`);
    if (!x) return null;
    a[q.id] = Number(x.value);
  }
  return a;
}
function editScoreLine() {
  const a = editAnswers();
  if (!a) { const left = questions.filter((q) => !$('msEditForm').querySelector(`input[name="e-${q.id}"]:checked`)).length; $('msEditScore').textContent = `Answer ${left} more question${left > 1 ? 's' : ''} to see the score.`; return; }
  const s = scoreOf(a); $('msEditScore').textContent = `Score: ${s} out of 100, ${bandOf(s).name}.`;
}
// The editor's two ways to add a result: answer the ten questions, or type in a paper test's score (v0.8). Editing a
// result keeps its way; only a new one offers the choice.
const editMode = () => (editing ? (editing.typed ? 'paper' : 'answers') : $('msEditForm').querySelector('input[name="e-mode"]:checked').value);
function showMode() {
  const paper = editMode() === 'paper';
  $('msEditPaper').hidden = !paper; $('msEditQs').hidden = paper; $('msEditScore').hidden = paper;
  $('msEditSub').textContent = paper
    ? 'The score from a paper test, a whole number from 0 to 100, and the day you took it. No answers are kept for it.'
    : 'Your score comes from your answers: change an answer and the score follows. The date is the day you took the test.';
}
const noteCount = (ta, out) => { out.textContent = `${[...ta.value].length} of 500`; };
function openEdit(r) {
  editing = r || null;
  $('msEditMode').hidden = Boolean(r);
  $('msEditForm').querySelector('input[name="e-mode"][value="answers"]').checked = true;
  $('msEditTyped').value = r && r.typed ? String(r.score) : '';
  $('msEditNote').value = r && r.typed && r.note ? r.note : '';
  noteCount($('msEditNote'), $('msEditNoteCount'));
  const today = isoDay(new Date());
  $('msEditTitle').textContent = r ? 'Edit this result' : 'Add a past score';
  $('msEditSave').textContent = 'Save to my Google Drive'; $('msEditSave').disabled = false;
  $('msEditDelete').hidden = !r; $('msEditDelete').disabled = false;
  $('msEditMsg').textContent = '';
  const date = $('msEditDate'); date.max = today; date.min = '1990-01-01';
  date.value = r ? (r.typed ? r.date : isoDay(new Date(r.savedAt))) : '';
  $('msEditQs').replaceChildren(...questions.map((q, i) => {
    const fs = el('fieldset', 'ms-q'); fs.append(el('legend', '', `${i + 1}. ${q.text}`));
    for (const o of q.options) {
      const lab = el('label'); const inp = el('input'); inp.type = 'radio'; inp.name = `e-${q.id}`; inp.value = String(o.value);
      inp.checked = Boolean(r) && Number(r.answers[q.id]) === o.value;
      lab.append(inp, document.createTextNode(' ' + o.label)); fs.append(lab);
    }
    return fs;
  }));
  editScoreLine(); showMode();
  if ($('msReport').open) $('msReport').close();
  $('msEdit').showModal();
  $('msEditTitle').focus();
}
function savedAtFor(dateValue) {
  // The same day as before keeps the original time; another day is saved at midday UTC on that day.
  if (editing && isoDay(new Date(editing.savedAt)) === dateValue) return editing.savedAt;
  const [y, m, d] = dateValue.split('-').map(Number); // local noon (review MKS-5)
  return new Date(y, m - 1, d, 12).toISOString();
}
async function saveEdit(e) {
  e.preventDefault();
  const msg = $('msEditMsg'), date = $('msEditDate').value, a = editAnswers();
  const real = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(`${date}T12:00:00.000Z`)) && new Date(`${date}T12:00:00.000Z`).toISOString().slice(0, 10) === date;
  if (!real || date > isoDay(new Date()) || date < '1990-01-01') { msg.textContent = 'Choose the date of the test: today or a day before.'; $('msEditDate').focus(); return; }
  if (editMode() === 'paper') { await savePaperEdit(date); return; }
  if (!a) { msg.textContent = 'Answer every question.'; return; }
  const savedAt = savedAtFor(date);
  if (editing && savedAt === editing.savedAt && questions.every((q) => Number(editing.answers[q.id]) === a[q.id])) { $('msEdit').close(); return; }
  const item = { id: crypto.randomUUID().replace(/-/g, ''), savedAt, label: LABEL, answers: a };
  $('msEditSave').disabled = true; $('msEditDelete').disabled = true;
  await whenFree(msg);
  msg.textContent = 'Saving to your Google Drive...';
  try { await whenNotBusy(() => storeNow.save(item)); }
  catch (err) { $('msEditSave').disabled = false; $('msEditDelete').disabled = false; msg.textContent = errorText(err); return; }
  let main = mainOnScreen().concat([item]);
  if (editing) {
    try { main = (await whenNotBusy(() => storeNow.removeChecks([editing.id]))).rows || main.filter((r) => r.id !== editing.id); }
    catch (err) {
      // From here the dialog edits the new row, so another Save cannot write a third copy (review ES-1).
      editing = item; $('msEditDelete').hidden = true;
      msg.textContent = `The changed result is saved, but the old one could not be removed (${errorText(err)}). Delete it from Every result.`;
      render(meNow, main.concat(paperOnScreen())); // both are in Drive: both are listed
      $('msEditSave').disabled = false; return;
    }
  }
  render(meNow, main.concat(paperOnScreen()));
  $('msEdit').close();
  $('msMsg').textContent = '';
}
// A typed score: saved as a new row, then the old one removed (rows are never edited in place).
async function savePaperEdit(date) {
  const msg = $('msEditMsg'), raw = $('msEditTyped').value.trim(), score = Number(raw), note = $('msEditNote').value;
  if (!/^\d{1,3}$/.test(raw) || score > 100) { msg.textContent = 'Type the score as a whole number from 0 to 100.'; $('msEditTyped').focus(); return; }
  if (editing && editing.date === date && editing.score === score && (editing.note || '') === note.trim()) { $('msEdit').close(); return; }
  $('msEditSave').disabled = true; $('msEditDelete').disabled = true;
  await whenFree(msg);
  msg.textContent = 'Saving to your Google Drive...';
  try {
    if (!paperSheet) paperSheet = openPaper(storeNow);
    await whenNotBusy(() => savePaper(paperSheet, { date, score, note }));
  } catch (err) { $('msEditSave').disabled = false; $('msEditDelete').disabled = false; msg.textContent = errorText(err); return; }
  if (editing) {
    try { await whenNotBusy(() => removePaper(paperSheet, [editing.id])); }
    catch (err) {
      editing = null; $('msEditDelete').hidden = true; $('msEditMode').hidden = true;
      msg.textContent = `The changed score is saved, but the old one could not be removed (${errorText(err)}). Delete it from Your results.`;
      try { render(meNow, await withPaper(meNow, mainOnScreen())); } catch { /* the view stays as it was */ }
      $('msEditSave').disabled = false; return;
    }
  }
  // Only the paper sheet is read again (its rows are made by the API, so they are not built here); not the results.
  try { render(meNow, await withPaper(meNow, mainOnScreen())); }
  catch (err) { msg.textContent = `Saved to your Google Drive, but your scores could not be read back (${errorText(err)}). Reload the page.`; $('msEditSave').disabled = false; return; }
  $('msEdit').close();
}
async function deleteEdit() {
  if (!editing || !window.confirm(`Delete your result of ${day(editing.savedAt)} from your Google Drive? This cannot be undone.`)) return;
  const msg = $('msEditMsg');
  $('msEditSave').disabled = true; $('msEditDelete').disabled = true;
  await whenFree(msg);
  msg.textContent = 'Deleting from your Google Drive...';
  if (editing.typed) {
    const gone = editing.id;
    try { await whenNotBusy(() => removePaper(paperSheet || (paperSheet = openPaper(storeNow)), [gone])); render(meNow, mainOnScreen().concat(paperOnScreen().filter((r) => r.id !== gone))); $('msEdit').close(); }
    catch (err) { $('msEditSave').disabled = false; $('msEditDelete').disabled = false; msg.textContent = errorText(err); }
    return;
  }
  try { const { rows } = await whenNotBusy(() => storeNow.removeChecks([editing.id])); render(meNow, (rows || mainOnScreen().filter((r) => r.id !== editing.id)).concat(paperOnScreen())); $('msEdit').close(); }
  catch (err) { $('msEditSave').disabled = false; $('msEditDelete').disabled = false; msg.textContent = errorText(err); }
}
// The profile (js/profile.mjs): read once per sign-in; the facts list shows it.
// A read that ends after the person changed (sign-out, another account) is dropped (review MKS-3). Only a row with the
// profile's own label counts (the label rule is shared with the results sheet; review MKS-3 info).
async function loadProfile(me) {
  let sheet = null, p = null;
  try { sheet = openProfile(storeNow); p = await readProfile(sheet, storeNow); } catch { p = null; }
  if (meNow !== me) return;
  if (sheet) profileSheet = sheet;
  profileNow = p && p.label === PROFILE_LABEL ? p : null;
  facts(meNow, rowsNow);
}
function openProfileDialog() {
  const a = profileNow?.answers || {}, form = $('msProfileForm');
  for (const x of form.querySelectorAll('input[type="radio"]')) x.checked = (x.name === 'p-knee' && x.value === a.knee) || (x.name === 'p-sex' && x.value === a.sex);
  const born = $('msProfileBorn'); born.max = String(new Date().getFullYear()); born.value = a.born ?? '';
  $('msProfileNote').value = a.note || ''; noteCount($('msProfileNote'), $('msProfileNoteCount'));
  $('msProfileMsg').textContent = ''; $('msProfileSave').disabled = false; $('msProfileClear').disabled = false;
  $('msProfileClear').hidden = !profileNow;
  $('msProfile').showModal(); $('msProfileTitle').focus();
}
async function saveProfile(e) {
  e.preventDefault();
  const form = $('msProfileForm'), msg = $('msProfileMsg'), bornText = $('msProfileBorn').value.trim();
  const pick = (n) => form.querySelector(`input[name="${n}"]:checked`)?.value ?? null;
  const born = bornText === '' ? null : Number(bornText);
  if (born !== null && (!Number.isInteger(born) || born < 1900 || born > new Date().getFullYear())) { msg.textContent = `Enter a year of birth from 1900 to ${new Date().getFullYear()}, or leave it empty.`; $('msProfileBorn').focus(); return; }
  const answers = { knee: pick('p-knee'), born, sex: pick('p-sex'), note: $('msProfileNote').value };
  if (!answers.knee && answers.born === null && !answers.sex && !answers.note.trim()) { msg.textContent = 'Fill in at least one field, or choose Cancel.'; return; }
  $('msProfileSave').disabled = true; $('msProfileClear').disabled = true;
  await whenFree(msg);
  msg.textContent = 'Saving to your Google Drive...';
  try {
    if (!profileSheet) profileSheet = openProfile(storeNow);
    profileNow = await whenNotBusy(() => saveProfileAndTidy(profileSheet, answers, storeNow));
    facts(meNow, rowsNow);
    $('msProfile').close();
  } catch (err) { msg.textContent = errorText(err); $('msProfileSave').disabled = false; $('msProfileClear').disabled = false; }
}
async function removeProfile() {
  if (!window.confirm('Remove your profile from your Google Drive? Your results stay. The empty "My Knee Score profile" spreadsheet stays in your Drive; delete it there if you like.')) return;
  const msg = $('msProfileMsg');
  $('msProfileSave').disabled = true; $('msProfileClear').disabled = true;
  await whenFree(msg);
  msg.textContent = 'Removing from your Google Drive...';
  try { await whenNotBusy(() => clearProfile(profileSheet || (profileSheet = openProfile(storeNow)), storeNow)); profileNow = null; facts(meNow, rowsNow); $('msProfile').close(); }
  catch (err) { msg.textContent = errorText(err); $('msProfileSave').disabled = false; $('msProfileClear').disabled = false; }
}

function dialogs() {
  // Your profile opens from the account menu (my-scores.html#profile) and from the line in Your data.
  window.addEventListener('hashchange', () => { if (location.hash === '#profile' && meNow) openProfileDialog(); });
  for (const a of document.querySelectorAll('#accountMenu a[href="my-scores.html#profile"]')) {
    a.addEventListener('click', (e) => { if (!meNow) return; e.preventDefault(); accountMenuClose(); openProfileDialog(); });
  }
  $('msAddEmpty').addEventListener('click', () => openEdit(null));
  $('msProfileForm').addEventListener('submit', saveProfile);
  $('msProfileClear').addEventListener('click', removeProfile);
  $('msProfileCancel').addEventListener('click', () => $('msProfile').close());
  $('msAdd').addEventListener('click', () => openEdit(null));
  $('msLatestReport').addEventListener('click', () => { if (rowsNow[0]) openReport(rowsNow[0].r); });
  $('msReportClose').addEventListener('click', () => $('msReport').close());
  $('msReportEdit').addEventListener('click', () => { if (reportOf) openEdit(reportOf); });
  $('msReportPrint').addEventListener('click', () => {
    document.body.classList.add('ms-print-report');
    window.print();
  });
  window.addEventListener('afterprint', () => document.body.classList.remove('ms-print-report'));
  // A change clears what the last Save said (a refusal or an error), unless a save is running (Dinis, 17 Dec 2026:
  // "that looks stuck (I was changing the data)").
  $('msEditForm').addEventListener('change', (e) => {
    if (!$('msEditSave').disabled) $('msEditMsg').textContent = '';
    if (e.target.name === 'e-mode') showMode(); else editScoreLine();
  });
  $('msEditNote').addEventListener('input', () => noteCount($('msEditNote'), $('msEditNoteCount')));
  $('msProfileNote').addEventListener('input', () => noteCount($('msProfileNote'), $('msProfileNoteCount')));
  $('msEditForm').addEventListener('submit', saveEdit);
  $('msEditDelete').addEventListener('click', deleteEdit);
  $('msEditCancel').addEventListener('click', () => $('msEdit').close());
}

// Started last, so every constant above is set before start() runs.
if (enabled()) start();
else { $('msSignin').hidden = true; $('msOff').hidden = false; }
