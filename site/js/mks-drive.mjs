// Google sign-in and Google Drive for the Short Knee Score result screen. Each result the person chooses to save goes
// to a spreadsheet in their own Google Drive through the template's drive-store.mjs (unchanged copy); nothing goes to
// this site. Hidden until config.clientId is set and the page is served from config.origin.
import { config } from './config.js';
import { questions } from './short-knee-score.mjs';
import { scoreOf } from './score.mjs';

const LABEL = 'Short Knee Score';
const box = document.getElementById('driveBox');
const form = document.getElementById('kneeForm');
const result = document.getElementById('result');

if (box && form && config.clientId && location.origin === config.origin) start();

async function start() {
  const btn = document.getElementById('driveSave');
  const msg = document.getElementById('driveMsg');
  const list = document.getElementById('driveHistory');
  const say = (t) => { msg.textContent = t; };
  let store, signedIn = false, savedFor = null;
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
  // A new result can be saved once; a retake makes a new one.
  new MutationObserver(() => { if (!result.classList.contains('show')) { savedFor = null; btn.disabled = false; } })
    .observe(result, { attributes: true, attributeFilter: ['class'] });

  btn.addEventListener('click', () => {
    const a = answers();
    if (!a || savedFor) return;
    btn.disabled = true;
    // signIn() asks Google before its first await, so the window opens from this tap (Safari).
    const ready = signedIn ? Promise.resolve() : store.signIn().then(() => store.grantDrive()).then(() => { signedIn = true; });
    ready.then(async () => {
      say('Saving to your Google Drive...');
      const item = { id: crypto.randomUUID().replace(/-/g, ''), savedAt: new Date().toISOString(), label: LABEL, answers: a };
      await store.save(item);
      savedFor = item.id;
      say('Saved to your Google Drive.');
      show(await store.history());
    }).catch((err) => {
      btn.disabled = false;
      say(err?.message || 'Google could not save this result. Try again.');
    });
  });
}
