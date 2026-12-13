// Google sign-in and Google Drive for the Short Knee Score. When the test opens, the person is asked once to sign in
// with Google (one consent: who they are, the site's hidden app data folder and only the files this site makes; Dinis,
// 13 Dec 2026), or to go on without saving, as on the original site. Signed in, each result is saved at the end to a
// spreadsheet in their own Google Drive through the template's drive-store.mjs (unchanged copy), and their earlier
// saved scores are listed; nothing goes to this site. Not signed in, the result screen still offers "Continue with
// Google and save". Hidden unless config.clientId is set and the page is served from config.origin.
import { config } from './config.js';
import { questions } from './short-knee-score.mjs';
import { scoreOf } from './score.mjs';

const LABEL = 'Short Knee Score';
// This site's wording for drive-store's error codes (its own messages name the health check).
const MESSAGES = {
  popup_blocked: "Google's window was blocked. Tap Continue with Google to open it.",
  cancelled: 'Sign-in was cancelled. Nothing was saved.',
  consent: 'Google access was cancelled or not fully granted. Nothing was saved.',
  drive_declined: 'Google signed you in without Drive access, which is needed to save. Try again and allow Drive.',
  expired: 'Google access expired. Tap the button to sign in again.',
  account_changed: 'The Google account changed. Tap the button to sign in again.',
  busy: 'Still working on the last request. Wait a moment.',
  unavailable: 'Google sign-in did not load. Check your connection, then reload the page.',
};
const box = document.getElementById('driveBox');
const form = document.getElementById('kneeForm');
const result = document.getElementById('result');
const app = document.getElementById('quizApp');
const gate = document.getElementById('driveGate');

if (box && form && app && gate && config.clientId && location.origin === config.origin) start();

async function start() {
  const btn = document.getElementById('driveSave');
  const msg = document.getElementById('driveMsg');
  const list = document.getElementById('driveHistory');
  const intro = document.getElementById('driveIntro');
  const gateBtn = document.getElementById('driveGateGo');
  const gateSkip = document.getElementById('driveGateSkip');
  const gateMsg = document.getElementById('driveGateMsg');
  const gateTitle = document.getElementById('driveGateTitle');
  const label = btn.textContent;
  const gateLabel = gateBtn.textContent;
  const say = (t) => { msg.textContent = t; };
  let store, user = null, skipped = false, savedFor = null;
  try {
    const [{ createDriveStore }, { loadGis }] = await Promise.all([import('./drive-store.mjs'), import('./gis.mjs')]);
    await loadGis();
    store = createDriveStore({
      clientId: config.clientId, questions, questionCount: questions.length, labelRule: config.responseLabel, config,
      painStore: { savePains: async () => ({ created: 0 }), listPains: async () => ({}) },
    });
  } catch { return; } // Google sign-in did not load: the page stays as the original, with PDF and email.
  box.hidden = false;

  function answers() {
    const a = {};
    for (const q of questions) {
      const el = form.querySelector(`input[name="${q.id}"]:checked`);
      if (!el) return null;
      a[q.id] = Number(el.value);
    }
    return a;
  }
  function show(items) {
    list.replaceChildren(...items.slice().sort((x, y) => y.savedAt.localeCompare(x.savedAt)).map((r) => {
      const li = document.createElement('li');
      li.textContent = `${new Date(r.savedAt).toLocaleDateString('en-GB')}: ${scoreOf(r.answers)} out of 100`;
      return li;
    }));
    list.hidden = items.length === 0;
  }
  function signedInView() {
    intro.textContent = `Signed in with Google${user && user.name ? ` as ${user.name}` : ''}. Your results are saved to a spreadsheet in your own Google Drive, never to us.`;
    btn.hidden = true;
  }
  // Sign in and set up Drive. signIn() asks Google before its first await, so the window opens from the tap (Safari).
  // The person counts as signed in only once Drive is set up too, so a failed grant leaves every button working.
  function connect() {
    let me = null;
    return store.signIn().then((m) => { me = m; return store.grantDrive(); }).then(() => { user = me || {}; signedInView(); });
  }
  const errorText = (err) => MESSAGES[err && err.code] || 'Google could not complete this. Check your connection and try again.';

  async function save() {
    const a = answers();
    if (!a || savedFor) return;
    const item = { id: crypto.randomUUID().replace(/-/g, ''), savedAt: new Date().toISOString(), label: LABEL, answers: a };
    savedFor = item.id;
    say('Saving to your Google Drive...');
    try {
      await store.save(item);
      say('Saved to your Google Drive.');
      if (user) btn.hidden = true;
      show(await store.history());
    } catch (err) {
      savedFor = null;
      btn.hidden = false; btn.disabled = false; btn.textContent = label;
      say(errorText(err));
    }
  }

  // The sign-in step, in front of question 1, each time the test opens until the person signs in or skips.
  function openGate() {
    if (user || skipped || !gate.hidden) return;
    gateMsg.textContent = '';
    gateBtn.disabled = false; gateBtn.textContent = gateLabel;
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
    connect().then(closeGate).catch((err) => {
      gateBtn.disabled = false;
      gateBtn.textContent = err && err.code === 'popup_blocked' ? 'Continue with Google' : gateLabel;
      gateMsg.textContent = errorText(err);
    });
  });
  gateSkip.addEventListener('click', () => { skipped = true; closeGate(); });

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
    connect().then(save).catch((err) => {
      btn.disabled = false;
      btn.textContent = err && err.code === 'popup_blocked' ? 'Continue with Google' : label;
      say(errorText(err));
    });
  });
}
