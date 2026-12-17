// What the page is doing with Google, as it happens (Dinis, 17 Dec 2026, 16:45Z: "I want to see all these requests
// and what exactly is being done"). One log in this page's memory: every request to Google with its plain-words step
// (mks-steps.mjs), method, host, cleaned path, status and time. Under each status line of the page (the loading card,
// "Saving to your Google Drive...", the busy message), a line names the request running now and its elapsed time;
// with debug mode on, the list of requests since that status line last changed shows too. No token, header, body
// or cell is kept or shown; nothing leaves the browser; it is gone on reload. Paths are cleaned as in mks-timings.mjs.
import { cleanPath } from './mks-timings.mjs';
import { stepOf, sameRequest } from './mks-steps.mjs';
import { debugOn } from './mks-debug.mjs';

const HOSTS = /(^|\.)(google\.com|googleapis\.com)$/, MAX = 300;
// The status lines of My area and of the home page's Drive panel, each with what its requests are called.
const STATUS_IDS = ['msLoadNow', 'msMsg', 'msEditMsg', 'msProfileMsg', 'driveMsg', 'driveGateMsg'];
const log = [], names = new Map(), raws = new WeakMap(); // file id -> app data file name, from Drive listings this page saw
let installed = false, seq = 0, current = null, timer = null, detail = false;
const boxes = new Map(); // status element -> { box, now, list, group, observer, changed }

export const activity = () => log.map((e) => ({ ...e }));
export const running = () => log.filter((e) => e.end == null);

function google(url) { try { const u = new URL(url, location.href); return u.protocol === 'https:' && HOSTS.test(u.hostname) ? u : null; } catch { return null; } }

export function installActivity() {
  if (installed || typeof globalThis.fetch !== 'function' || typeof document === 'undefined') return false;
  installed = true; detail = debugOn();
  const real = globalThis.fetch;
  globalThis.fetch = async function activityFetch(input, init = {}) {
    const req = input instanceof Request ? input : null;
    const u = google(req ? req.url : String(input));
    if (!u) return real.call(this, input, init);
    // A status line changed just before this request: its group starts now, not when the observer reports it later.
    for (const b of boxes.values()) if (b.observer.takeRecords().length) b.changed();
    const method = (init.method || req?.method || 'GET').toUpperCase();
    const id = u.pathname.split('/').pop();
    const searched = /^name = '([^']+)'/.exec(u.searchParams.get('q') || '')?.[1] || '';
    const e = { id: ++seq, group: current, method, host: u.hostname, path: cleanPath(u.pathname),
      step: stepOf(u.hostname, u.pathname, method, searched || names.get(id) || ''), start: performance.now(), end: null, status: null };
    // How many times this exact request was made before: compared on the full path, which stays in memory and is never
    // shown (two reads of different files are not a repeat; review MK-R4).
    raws.set(e, u.pathname + u.search.replace(/access_token=[^&]*/, ''));
    e.repeat = log.filter((x) => sameRequest(x, e) && raws.get(x) === raws.get(e)).length;
    log.push(e); if (log.length > MAX) log.shift();
    tick(); draw();
    try {
      const res = await real.call(this, input, init);
      e.status = res.status;
      // A listing names the files it found: kept (id -> name) so a later read can say which file it reads.
      if (searched && res.ok) res.clone().json().then((j) => { for (const f of j.files || []) if (f.id && f.name) names.set(f.id, f.name); }, () => {});
      return res;
    } catch (err) { e.status = 'failed'; throw err; }
    finally { e.end = performance.now(); draw(); }
  };
  const start = () => {
    for (const id of STATUS_IDS) { const s = document.getElementById(id); if (s) watch(s); }
    // Beside this module, so it also loads under a base path (a fork at /Site__Health__MyKneeScore/; review MK-R1).
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../css/activity.css', import.meta.url).href }));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  return true;
}

// A status line: a new text starts a new group, so the list under it shows the requests for what it now says.
function watch(s) {
  const box = document.createElement('div'); box.className = 'act'; box.hidden = true;
  const now = document.createElement('p'); now.className = 'act-now';
  const list = document.createElement('ol'); list.className = 'act-list'; list.hidden = !detail;
  list.setAttribute('aria-label', 'Requests to Google for this step');
  box.append(now, list); s.after(box);
  const b = { box, now, list, group: null, since: 0, observer: null, changed: null };
  b.changed = () => { if (s.textContent.trim()) { b.group = current = `${s.id}:${++seq}`; b.since = performance.now(); } draw(); };
  b.observer = new MutationObserver(b.changed);
  b.observer.observe(s, { childList: true, characterData: true, subtree: true });
  boxes.set(s, b);
  if (s.textContent.trim()) b.changed();
}

const secs = (ms) => `${(ms / 1000).toFixed(1)} s`;
function tick() {
  if (timer) return;
  timer = setInterval(() => { draw(); if (!running().length) { clearInterval(timer); timer = null; } }, 200);
}
function line(e) {
  const li = document.createElement('li');
  const done = e.end != null;
  li.className = done ? (typeof e.status === 'number' && e.status < 400 ? 'act-ok' : 'act-bad') : 'act-run';
  const t = done ? `${Math.round(e.end - e.start)} ms` : `running ${secs(performance.now() - e.start)}`;
  li.textContent = `${e.step} · ${e.method} ${e.host}${e.path} · ${done ? e.status : '…'} · ${t}${e.repeat ? ` · repeat ${e.repeat}` : ''}`;
  if (e.repeat) li.classList.add('act-again');
  return li;
}
export function draw() {
  const live = running(), top = live[live.length - 1];
  for (const [s, b] of boxes) {
    const shown = Boolean(s.textContent.trim());
    const mine = log.filter((e) => e.group === b.group);
    // The request running now, how many this status line has made, and the time since it appeared.
    const so = secs(performance.now() - b.since);
    b.now.textContent = !top ? '' : top.group === b.group
      ? `Now: ${top.step} · request ${mine.length} for this step · ${so} so far`
      : `Now: ${top.step} (an earlier step still running) · ${so} so far`;
    b.now.hidden = !top;
    if (detail) { b.list.replaceChildren(...mine.map(line)); if (top) b.list.scrollTop = b.list.scrollHeight; } // the newest in view
    b.box.hidden = !shown || (!top && !(detail && mine.length));
  }
}
