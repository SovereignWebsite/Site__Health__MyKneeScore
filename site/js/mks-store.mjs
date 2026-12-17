// What the home page's Drive panel and the My scores page share: whether Google mode runs here, opening the health check
// template's API (site/api/v0/v0.8/, an unchanged byte-for-byte copy of the frozen release, checked against its
// manifest by tests/api-pin.test.mjs) with this site's settings, and this site's wording for its error codes.
import { clearTimings } from './mks-timings.mjs';
import { installDebug, debugReset } from './mks-debug.mjs';
import { installActivity } from './mks-activity.mjs';
import { obs } from './obs.mjs';
import { config } from './config.js';
import { questions } from './short-knee-score.mjs';

export const API = '../api/v0/v0.8/';
export const LABEL = 'Short Knee Score';
// This site's wording for drive-store's error codes (its own messages name the health check).
export const MESSAGES = {
  popup_blocked: "Google's window was blocked. Tap Continue with Google to open it.",
  cancelled: 'Sign-in was cancelled. Nothing was saved.',
  consent: 'Google access was cancelled or not fully granted. Nothing was saved.',
  drive_declined: 'Google signed you in without Drive access, which is needed to save. Try again and allow Drive.',
  expired: 'Google access expired. Tap the button to sign in again.',
  account_changed: 'The Google account changed. Tap the button to sign in again.',
  busy: 'Still working on the last request. Wait a moment.',
  unavailable: 'Google sign-in did not load. Check your connection, then reload the page.',
};
export const errorText = (err) => MESSAGES[err && err.code] ||
  `Google could not complete this. Check your connection and try again.${err && err.code ? ` (${String(err.code).slice(0, 40)})` : ''}`;
export const enabled = () => Boolean(config.clientId) && location.origin === config.origin;

// Loads Google sign-in and returns the store, or null when it cannot load (the page then works as the original).
export async function openStore() {
  installDebug(); // off unless this browser turned debug mode on
  installActivity(); // the running request under each status line; the full list too in debug mode (mks-activity.mjs)
  try {
    // configure() first, from the same prefix as the modules (api-guide: a different URL is a separate instance), so
    // every module that reads getConfig() sees this site's values (the v0.1 sheet notes said "Health check").
    const { configure } = await import('../api/v0/v0.8/site-config.mjs');
    configure({ ...config }, { lock: true });
    const [{ createDriveStore }, { loadGis }] = await Promise.all([import('../api/v0/v0.8/drive-store.mjs'), import('../api/v0/v0.8/gis.mjs')]);
    await loadGis();
    return createDriveStore({
      clientId: config.clientId, questions, questionCount: questions.length, labelRule: config.responseLabel, config,
      painStore: { savePains: async () => ({ created: 0 }), listPains: async () => ({}) },
      // Keep the sign-in (Dinis, 14 Dec 2026: "yes, keep sign-in across reloads on all sites"; in v0.3 G17 keeps it in
      // this browser for at most the token's hour, his "Keep it in local storage"); also needs config.staySignedIn.
      // privacy.html says so.
      staySignedIn: true,
    });
  } catch { return null; }
}

// Sign in, then set up Drive. signIn() asks Google before its first await, so call this from the tap itself (Safari).
// Resolves to the person ({ name, email, ... }) only once Drive is set up too.
// stage(n) reports progress for the page's loading card: 0 waiting for Google's window, 1 opening Drive.
export function connect(store, stage = () => {}) {
  let me = null;
  stage(0);
  obs('signin.started');
  return store.signIn().then((m) => { me = m; stage(1); return store.grantDrive(); })
    .then(() => { signedHint.set(Date.now() + HINT_FRESH_MS); obs('signin.ok'); return me || {}; },
      (err) => { obs('signin.failed'); throw err; });
}

// A note in this browser that someone is signed in here, and until when: a time only, no name, email or data
// (Dinis, 14 Dec 2026: "see what you need to cache so that the experience is much smoother"). With it, a page shows
// its loading steps at once instead of a sign-in button, and the test does not ask to sign in again, while the kept
// sign-in is taken back. It ends with sign-out, with a failed take-back and at most when Google's hour ends.
const HINT_KEY = 'mykneescore.signed-in-until';
const HINT_FRESH_MS = 55 * 60 * 1000; // after a fresh sign-in: Google's token lasts an hour
const HINT_RESUMED_MS = 10 * 60 * 1000; // after a take-back with no note: the token's end is not known here
export const signedHint = {
  active() { try { return Number(localStorage.getItem(HINT_KEY) || 0) > Date.now(); } catch { return false; } },
  set(until) { try { localStorage.setItem(HINT_KEY, String(until)); } catch { /* the page still works, only slower */ } },
  clear() { try { localStorage.removeItem(HINT_KEY); } catch { /* nothing to clear */ } },
};

// Newest first.
export const newestFirst = (items) => items.slice().sort((x, y) => y.savedAt.localeCompare(x.savedAt));

// After a reload, a move to another page or a new tab: the sign-in this browser kept (up to an hour), taken back with no pop-up. Resolves
// to the person only when Drive came with it (nothing to ask), else null and the page shows its sign-in button.
// Then Drive is set up as after a fresh sign-in (grantDrive(): with the access already held it asks Google nothing),
// so a page reads exactly as it does after Continue with Google (Dinis, 14 Dec 2026: signed in on the home page, My
// area offered Continue with Google; as the template's own reload test does, resume() then grantDrive()).
// If that set-up fails (a token about to expire, access removed elsewhere, a changed file in Drive), the kept sign-in
// is ended here too, so nothing is left half signed in, and the error is kept in resumeError for the page to say
// (review of 8d5a2f6, cl-1.google.dev gen 6).
export let resumeError = null;
// stage(n): 0 checking the kept sign-in, 1 opening Drive.
export async function resume(store, stage = () => {}) {
  resumeError = null;
  try {
    stage(0);
    const me = await store.resume();
    if (!me || !store.driveGranted) { signedHint.clear(); return null; }
    stage(1);
    try { await store.grantDrive(); }
    catch (err) { resumeError = err; signedHint.clear(); try { await store.signOut(); } catch { /* nothing kept either way */ } return null; }
    if (!signedHint.active()) signedHint.set(Date.now() + HINT_RESUMED_MS);
    return me;
  } catch { signedHint.clear(); return null; }
}

// End the session here: forget the token and the sign-in this browser kept.
export async function signOut(store) {
  debugReset(); // review MKS-17
  clearTimings({ stop: true }); // a shared computer keeps no trace of the visits (review MKS-13)
  signedHint.clear();
  try { await store.signOut(); } catch { /* nothing kept is left either way */ }
}

// The account control at the top right: the person's initial and first name once signed in, "Sign in" when not.
export function showAccount(me) {
  const a = document.getElementById('account');
  if (!a) return;
  const text = document.getElementById('accountText'), initial = document.getElementById('accountInitial'), icon = a.querySelector('.account-icon');
  const menu = document.getElementById('accountMenu');
  if (menu) menu.hidden = true;
  a.dataset.pending = me === 'pending' ? '1' : '';
  if (me === 'pending') {
    // Signed in here earlier and being taken back: no sign-in offer, no menu yet.
    a.removeAttribute('aria-expanded'); a.dataset.signedIn = '';
    text.textContent = 'Signing in...';
    initial.hidden = true; if (icon) icon.removeAttribute('hidden');
    a.setAttribute('aria-label', 'Taking back your Google sign-in');
    return;
  }
  if (me) a.setAttribute('aria-expanded', 'false'); else a.removeAttribute('aria-expanded');
  a.dataset.signedIn = me ? '1' : '';
  if (me) {
    const first = String(me.given_name || me.name || '').trim().split(/\s+/)[0] || 'My area';
    text.textContent = first;
    initial.textContent = first.charAt(0).toUpperCase();
    initial.hidden = false; if (icon) icon.setAttribute('hidden', ''); // an SVG element has no hidden property
    a.setAttribute('aria-label', `Account menu, signed in as ${me.name || first}`);
  } else {
    text.textContent = 'Sign in';
    initial.hidden = true; if (icon) icon.removeAttribute('hidden');
    a.setAttribute('aria-label', 'Sign in with Google and open My area');
  }
}

// Signed in, a tap on the account control opens its menu (My scores, Sign out) instead of following the link; Escape or
// a tap elsewhere closes it. Signed out, the page's own handler signs in. Returns true when it handled the tap.
export function accountTap(e) {
  const a = document.getElementById('account'), menu = document.getElementById('accountMenu');
  if (a.dataset.pending) { e.preventDefault(); return true; } // nothing to do until the take-back ends
  if (!menu || !a.dataset.signedIn) return false;
  e.preventDefault();
  const open = menu.hidden;
  menu.hidden = !open; a.setAttribute('aria-expanded', String(open));
  if (open) menu.querySelector('a, button').focus();
  return true;
}
export function accountMenuClose() {
  const a = document.getElementById('account'), menu = document.getElementById('accountMenu');
  if (!menu || menu.hidden) return;
  menu.hidden = true; a.setAttribute('aria-expanded', 'false');
}
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.getElementById('accountMenu')?.hidden) { accountMenuClose(); document.getElementById('account').focus(); } });
  document.addEventListener('click', (e) => { if (!e.target.closest?.('.account-wrap')) accountMenuClose(); });
}
