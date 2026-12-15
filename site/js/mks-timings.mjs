// Request timings, kept on this device only (localStorage), so the owner can see on /admin/requests.html where the
// wait goes when the scores load from Google. Nothing here leaves the browser. Stored per entry: the time, the
// host, the path with long ids and every query string removed, the start and length in ms, and the status code
// where the browser gives one. No token, no file name, no answer and no score is kept.
const KEY = 'mykneescore.timings', MAX = 400;
const HOSTS = /(^|\.)(google\.com|googleapis\.com|gstatic\.com|googleusercontent\.com)$/;
const run = Math.round(performance.timeOrigin);
const page = location.pathname;

function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }
function keep(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch { /* no storage: nothing is kept */ } }
function add(e) { const list = load(); list.push({ run, page, ...e }); keep(list); }

// Long ids in a path (Drive file ids, sheet ids) become "…", so the log names the kind of call, not the file.
export function cleanPath(p) { return p.split('/').map((s) => (s.length >= 20 ? '…' : s)).join('/'); }

export function mark(name) { add({ kind: 'step', name, start: Math.round(performance.now()) }); }

export function readTimings() { return load(); }
export function clearTimings() { try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ } }

try {
  new PerformanceObserver((l) => {
    for (const r of l.getEntries()) {
      let u; try { u = new URL(r.name); } catch { continue; }
      if (!HOSTS.test(u.hostname)) continue;
      add({ kind: 'request', host: u.hostname, path: cleanPath(u.pathname), type: r.initiatorType,
        start: Math.round(r.startTime), dur: Math.round(r.duration), status: r.responseStatus || 0 });
    }
  }).observe({ type: 'resource', buffered: true });
} catch { /* an older browser: steps only */ }
