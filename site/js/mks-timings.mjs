// Request timings, kept on this device only (localStorage), so the owner can see on /admin/requests.html where the
// wait goes when the scores load from Google. Nothing here leaves the browser. Stored per entry: the time, the
// host, the path with long ids and every query string removed, the start and length in ms, and the status code
// where the browser gives one. No token, no file name, no answer and no score is kept.
const KEY = 'mykneescore.timings', MAX = 400, AGE = 7 * 86400000;
const HOSTS = /(^|\.)(google\.com|googleapis\.com|gstatic\.com|googleusercontent\.com)$/;
const run = Math.round(performance.timeOrigin);
const page = globalThis.location ? location.pathname : '';

// Entries older than seven days are dropped at every read and write (review MKS-13).
function load() { try { if (!globalThis.localStorage) return []; const now = Date.now(); return JSON.parse(localStorage.getItem(KEY) || '[]').filter((e) => now - e.run < AGE); } catch { return []; } }
function keep(list) { try { if (globalThis.localStorage) localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch { /* no storage: nothing is kept */ } }
// After a clear (Sign out) nothing more is kept from this page, not even the revoke that follows (review MKS-15).
let stopped = false, started = false;
function add(e) { if (stopped) return; const list = load(); list.push({ run, page, ...e }); keep(list); }

// A path keeps only the kind of call: a segment after files, spreadsheets, values, users or messages, a segment of
// 20 or more characters, one with @ or ~, a token-like one (ya29) and any run of six or more digits become "…"
// (Semgrep's review, as in the template's cleanPath).
const AFTER = new Set(['files', 'spreadsheets', 'values', 'users', 'messages']);
export function cleanPath(p) {
  const parts = p.split('/');
  const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } }; // %40 counts as @ (Semgrep nit)
  return parts.map((s, i) => { const d = dec(s); return (i > 0 && AFTER.has(dec(parts[i - 1]))) || d.length >= 20 || /[@~]|ya29|\d{6,}/.test(d) ? (s ? '…' : s) : s; }).join('/');
}

// The entry kept for one resource timing, or null when it is not a request to Google.
export function entryOf(r) {
  let u; try { u = new URL(r.name); } catch { return null; }
  if (u.protocol !== 'https:' || !HOSTS.test(u.hostname)) return null;
  return { kind: 'request', host: u.hostname, path: cleanPath(u.pathname), type: r.initiatorType,
    start: Math.round(r.startTime), dur: Math.round(r.duration), status: r.responseStatus || 0 };
}

export function mark(name) { add({ kind: 'step', name, start: Math.round(performance.now()) }); }

export function readTimings() { return load(); }
export function clearTimings({ stop = false } = {}) { if (stop) stopped = true; try { globalThis.localStorage?.removeItem(KEY); } catch { /* nothing to clear */ } }

// Only My area calls this, so other pages keep nothing (review MKS-15).
export function startTimings() {
  if (started) return; started = true;
  try {
    new PerformanceObserver((l) => { for (const r of l.getEntries()) { const e = entryOf(r); if (e) add(e); } })
      .observe({ type: 'resource', buffered: true });
  } catch { /* an older browser: steps only */ }
}
