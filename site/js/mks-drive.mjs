// Google sign-in and Google Drive for the Short Knee Score. When the test opens, the person is asked once to sign in
// with Google (one consent: who they are, the site's hidden app data folder and only the files this site makes; Dinis,
// 13 Dec 2026), or to go on without saving, as on the original site. Once signed in, the card says so and lists their
// last saved scores; each result is then saved at the end to a spreadsheet in their own Google Drive through the
// template API (site/api/v0/v0.8). Nothing goes to this site. Not signed in, the result screen still offers
// "Continue with Google and save". Hidden unless config.clientId is set and the page is served from config.origin.
import { questions } from './short-knee-score.mjs';
import { scoreOf, bandOf } from './score.mjs';
import { testOptions } from './test-options.mjs';
import { signedHint, resumeError, LABEL, errorText, enabled, openStore, connect, newestFirst, resume, signOut, showAccount, accountTap } from './mks-store.mjs';

const $ = (id) => document.getElementById(id);
const box = $('driveBox'), form = $('kneeForm'), result = $('result'), app = $('quizApp'), gate = $('driveGate');

if (box && form && app && gate && enabled()) start();

async function start() {
  const btn = $('driveSave'), msg = $('driveMsg'), list = $('driveHistory'), intro = $('driveIntro'), all = $('driveAll');
  const ask = $('driveGateAsk'), done = $('driveGateDone'), gateBtn = $('driveGateGo'), gateSkip = $('driveGateSkip');
  const gateMsg = $('driveGateMsg'), gateTitle = $('driveGateTitle'), gateWho = $('driveGateWho');
  const recent = $('driveGateRecent'), recentList = $('driveGateList'), startBtn = $('driveGateStart');
  const label = btn.textContent, gateLabel = gateBtn.textContent;
  const say = (t) => { msg.textContent = t; };
  let user = null, skipped = false, savedFor = null;
  // Signed in here earlier (the note in mks-store): the header says so at once, and the test asks nothing while the
  // kept sign-in is taken back (Dinis, 14 Dec 2026: the test start asked to connect again).
  const hinted = signedHint.active();
  if (hinted) showAccount('pending');
  const store = await openStore();
  if (!store) { if (hinted) showAccount(null); return; } // Google sign-in did not load: the page stays as the original.
  box.hidden = false;
  const out = $('driveSignOut'), account = $('account'), mine = $('heroMine');
  if (!hinted) showAccount(null);
  const opts = testOptions({ form, questions, scoreOf });

  function answers() {
    const a = {};
    for (const q of questions) {
      const el = form.querySelector(`input[name="${q.id}"]:checked`);
      if (!el) return null;
      a[q.id] = Number(el.value);
    }
    return a;
  }
  const line = (r) => { const s = scoreOf(r.answers); return `${new Date(r.savedAt).toLocaleDateString('en-GB')}: ${s} out of 100, ${bandOf(s).name}`; };
  function fill(ol, items, max) {
    ol.replaceChildren(...newestFirst(items).slice(0, max).map((r) => { const li = document.createElement('li'); li.textContent = line(r); return li; }));
  }
  function show(items) { fill(list, items, 5); list.hidden = items.length === 0; all.hidden = items.length === 0; }
  // The hero line for a signed-in person: their last saved score, with links to My area and its report.
  // Drawn from items already read (newest first), so a save can redraw it without reading again (synthetic user, SY-3).
  function drawHero(items) {
    if (!items.length || !user) { mine.hidden = true; return; }
    const s = scoreOf(items[0].answers);
    mine.replaceChildren(document.createTextNode(`Your last saved score: ${s} out of 100, ${bandOf(s).name}, on ${new Date(items[0].savedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}. `),
      Object.assign(document.createElement('a'), { href: 'my-scores.html', textContent: 'Open My area and your report' }));
    mine.hidden = false;
  }
  async function heroLine() {
    try {
      const items = newestFirst(await store.history());
      if (user) opts.setItems(items);
      drawHero(items);
    } catch (err) {
      // Said, not hidden (review of 8d5a2f6): the code tells which failure it was.
      mine.replaceChildren(document.createTextNode(`Your saved scores could not be read: ${errorText(err)} `),
        Object.assign(document.createElement('a'), { href: 'my-scores.html', textContent: 'Open My area' }));
      mine.hidden = !user;
    }
  }
  function signedIn(me) {
    user = me;
    showAccount(me);
    heroLine();
    const who = me.name ? ` as ${me.name}` : '';
    intro.textContent = `Signed in with Google${who}. Your results are saved to a spreadsheet in your own Google Drive, never to us.`;
    btn.hidden = true;
    gateWho.textContent = `You are signed in with Google${who}. When you finish the questions, your result is saved to the "My Knee Score results" spreadsheet in your own Google Drive.`;
    out.hidden = false;
  }
  function signedOut() {
    user = null;
    showAccount(null); mine.hidden = true; opts.signedOut();
    intro.textContent = intro.dataset.text;
    btn.hidden = false; btn.disabled = false; btn.textContent = label;
    out.hidden = true; list.hidden = true; all.hidden = true; say('Signed out. Nothing more is saved.');
  }
  intro.dataset.text = intro.textContent;
  out.addEventListener('click', () => { signOut(store).then(signedOut); });
  $('accountOut').addEventListener('click', () => { signOut(store).then(signedOut); });
  // Signed in earlier in this browser: take it back with no pop-up. Until that check ends, the card in front of question 1
  // says so and waits; signed in, it closes by itself (Dinis, 14 Dec 2026: from My area, Take the test asked him to
  // sign in again because the card opened before the check had finished).
  let resuming = true;
  // A check that never ends (a stalled Google call) must not lock the card: after 8 s it offers sign-in and skip; a late
  // sign-in still closes it (review MKS-1, cl-1.google.dev gen 6).
  setTimeout(() => { if (resuming) { resuming = false; if (!gate.hidden) readyGate(); } }, 8000);
  resume(store).then((me) => {
    resuming = false;
    if (me && !user) signedIn(me);
    if (!me && hinted) showAccount(null);
    if (user) closeGate(); else if (!gate.hidden) readyGate();
    // The note said signed in, but the take-back failed: offer sign-in at the start of the test, never in its middle.
    else if (hinted && app.classList.contains('open') && !app.hidden && !form.querySelector('input:checked')) openGate();
    if (!me && resumeError) {
      const t = `Your kept sign-in could not open your Drive: ${errorText(resumeError)} Continue with Google to sign in again.`;
      say(t); if (!gate.hidden) gateMsg.textContent = t;
    }
  });
  // The account control at the top right: signed out, it signs in here (from the tap, for Safari); signed in, it opens
  // My area.
  account.addEventListener('click', (e) => {
    if (accountTap(e) || user) return;
    e.preventDefault();
    connect(store).then((me) => signedIn(me)).catch((err) => { say(errorText(err)); });
  });

  async function save() {
    const a = answers();
    if (!a || savedFor) return;
    // The date from the test's Options (today unless the person chose a day before).
    const savedAt = opts.savedAt();
    if (!savedAt) { say('Choose the date of this test in Options (today or a day before), then save.'); btn.hidden = false; btn.disabled = false; return; }
    const item = { id: crypto.randomUUID().replace(/-/g, ''), savedAt, label: LABEL, answers: a };
    savedFor = item.id;
    say('Saving to your Google Drive...');
    try {
      await store.save(item);
      const dated = opts.dateLabel();
      say(dated ? `Saved to your Google Drive, dated ${dated}.` : 'Saved to your Google Drive.');
      if (user) btn.hidden = true;
      const items = await store.history();
      show(items); opts.refresh(newestFirst(items)); drawHero(newestFirst(items));
    } catch (err) {
      savedFor = null;
      btn.hidden = false; btn.disabled = false; btn.textContent = label;
      say(errorText(err));
    }
  }

  // The sign-in card, in front of question 1, each time the test opens until the person signs in or skips.
  function readyGate() {
    gateMsg.textContent = '';
    gateBtn.disabled = false; gateBtn.textContent = gateLabel; gateSkip.disabled = false;
  }
  function openGate() {
    if (user || skipped || signedHint.active() || !gate.hidden) return;
    ask.hidden = false; done.hidden = true;
    if (resuming) { gateBtn.disabled = true; gateSkip.disabled = true; gateMsg.textContent = 'Checking your Google sign-in...'; }
    else readyGate();
    app.classList.add('gating');
    gate.hidden = false;
    gateTitle.focus();
  }
  function closeGate() {
    if (gate.hidden) return;
    app.classList.remove('gating');
    gate.hidden = true;
    const h = app.querySelector('.q-slide.active .q-title');
    if (h) h.focus();
  }
  new MutationObserver(() => {
    if (app.classList.contains('open') && !app.hidden) openGate(); else closeGate();
  }).observe(app, { attributes: true, attributeFilter: ['class', 'hidden'] });
  if (app.classList.contains('open')) openGate();

  gateBtn.addEventListener('click', () => {
    gateBtn.disabled = true;
    gateMsg.textContent = '';
    connect(store).then(async (me) => {
      signedIn(me);
      ask.hidden = true; done.hidden = false;
      startBtn.focus();
      try {
        const items = await store.history();
        fill(recentList, items, 3);
        recent.hidden = items.length === 0;
        if (!items.length) gateWho.textContent += ' You have no saved scores yet: this will be your first.';
      } catch { /* the list is a convenience; saving still works */ }
    }).catch((err) => {
      gateBtn.disabled = false;
      gateBtn.textContent = err && err.code === 'popup_blocked' ? 'Continue with Google' : gateLabel;
      gateMsg.textContent = errorText(err);
    });
  });
  gateSkip.addEventListener('click', () => { skipped = true; closeGate(); });
  startBtn.addEventListener('click', closeGate);

  // Signed in: the result is saved as soon as it shows. A retake makes a new one.
  new MutationObserver(() => {
    if (result.classList.contains('show')) { if (user) save(); }
    else { savedFor = null; if (!user) { btn.disabled = false; btn.textContent = label; } }
  }).observe(result, { attributes: true, attributeFilter: ['class'] });

  // The result screen's button: signed in, it saves (a retry after a failed automatic save); not signed in, it signs
  // in and saves in one go.
  btn.addEventListener('click', () => {
    if (!answers() || savedFor) return;
    btn.disabled = true;
    if (user) { save(); return; }
    connect(store).then((me) => { signedIn(me); return save(); }).catch((err) => {
      btn.disabled = false;
      btn.textContent = err && err.code === 'popup_blocked' ? 'Continue with Google' : label;
      say(errorText(err));
    });
  });
}
