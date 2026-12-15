// Debug mode: a panel on the right that pushes the page aside and shows every network call this page makes (the
// request and response, headers and bodies) and, beside them, what the site made of the data after decryption.
// Off unless this browser turned it on (/admin/requests.html, or ?debug=on; ?debug=off turns it off). Only the
// switch is kept (localStorage 'mykneescore.debug'); what the panel shows lives in this page's memory and is gone on
// reload. Access tokens are masked wherever they appear. Nothing is sent anywhere.
const KEY = 'mykneescore.debug', MAX = 300, CUT = 20000;
const entries = [];
let installed = false, panel = null, list = null, filter = '', seq = 0;
const opened = new Set(); // which items are open, kept across redraws

export function debugOn() {
  try {
    const q = new URLSearchParams(location.search).get('debug');
    if (q === 'on') localStorage.setItem(KEY, 'on');
    if (q === 'off') localStorage.removeItem(KEY);
    return localStorage.getItem(KEY) === 'on';
  } catch { return false; }
}
export function setDebug(on) { try { if (on) localStorage.setItem(KEY, 'on'); else localStorage.removeItem(KEY); } catch { /* no storage */ } }

// Tokens never show: Google access tokens (ya29.), bearer values and token fields in bodies.
export function mask(s) {
  return String(s)
    .replace(/(Bearer\s+)[\w.~+/=-]+/gi, '$1[masked]')
    .replace(/ya29\.[\w.-]+/g, 'ya29.[masked]')
    .replace(/("?(?:access_token|refresh_token|id_token)"?\s*[:=]\s*"?)[^"&,\s}]+/gi, '$1[masked]');
}
const cut = (s) => (s.length > CUT ? s.slice(0, CUT) + `\n… (${s.length - CUT} more characters)` : s);
const headersOf = (h) => { try { return Object.fromEntries(new Headers(h || {}).entries()); } catch { return {}; } };
function bodyText(b) {
  if (b == null) return '';
  if (typeof b === 'string') return b;
  if (b instanceof URLSearchParams) return b.toString();
  if (b instanceof Blob) return `[${b.type || 'binary'} ${b.size} bytes]`;
  if (b instanceof FormData) return [...b.entries()].map(([k, v]) => `${k}=${typeof v === 'string' ? v : '[file]'}`).join('\n');
  return `[${Object.prototype.toString.call(b).slice(8, -1)}]`;
}
function pretty(s) { try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; } }

function push(e) {
  entries.push(e); if (entries.length > MAX) entries.shift();
  if (panel) draw();
}

// What the site made of the data: called by the page after it decrypts or reads something.
export function debugLog(label, data) {
  if (!installed) return;
  let text; try { text = typeof data === 'string' ? data : JSON.stringify(data, null, 2); } catch { text = String(data); }
  push({ id: ++seq, kind: 'app', at: Math.round(performance.now()), label, body: cut(mask(text)) });
}

export function installDebug() {
  if (installed || !debugOn() || typeof globalThis.fetch !== 'function') return false;
  installed = true;
  const real = globalThis.fetch;
  globalThis.fetch = async function debugFetch(input, init = {}) {
    const req = input instanceof Request ? input : null;
    const url = req ? req.url : String(input), method = (init.method || req?.method || 'GET').toUpperCase();
    const e = { id: ++seq, kind: 'net', at: Math.round(performance.now()), method, url: mask(url),
      reqHeaders: mask(JSON.stringify(headersOf(init.headers || req?.headers), null, 2)), reqBody: cut(mask(pretty(bodyText(init.body)))) };
    const t0 = performance.now();
    try {
      const res = await real.call(this, input, init);
      e.ms = Math.round(performance.now() - t0); e.status = res.status;
      e.resHeaders = mask(JSON.stringify(headersOf(res.headers), null, 2));
      push(e);
      res.clone().text().then((t) => { e.resBody = cut(mask(pretty(t))); if (panel) draw(); }, () => { e.resBody = '[unreadable]'; });
      return res;
    } catch (err) {
      e.ms = Math.round(performance.now() - t0); e.status = 'failed'; e.resBody = mask(String(err)); push(e);
      throw err;
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true }); else mount();
  return true;
}

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
function block(title, text) { const d = el('div', 'dbg-block'); d.append(el('div', 'dbg-h', title), el('pre', 'dbg-pre', text || '(empty)')); return d; }

function mount() {
  const css = el('link'); css.rel = 'stylesheet'; css.href = '/css/debug.css'; document.head.append(css);
  const tab = el('button', 'dbg-tab', 'Debug'); tab.type = 'button'; tab.setAttribute('aria-expanded', 'false'); tab.setAttribute('aria-controls', 'dbgPanel');
  panel = el('aside', 'dbg-panel'); panel.id = 'dbgPanel'; panel.setAttribute('aria-label', 'Debug: network and data'); panel.hidden = true;
  const head = el('div', 'dbg-top');
  const title = el('strong', null, 'Debug');
  const find = el('input', 'dbg-find'); find.type = 'search'; find.placeholder = 'Filter'; find.setAttribute('aria-label', 'Filter the calls');
  find.addEventListener('input', () => { filter = find.value.toLowerCase(); draw(); });
  const clear = el('button', 'dbg-btn', 'Clear'); clear.type = 'button'; clear.addEventListener('click', () => { entries.length = 0; draw(); });
  const save = el('button', 'dbg-btn', 'Save'); save.type = 'button'; save.addEventListener('click', () => {
    const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(entries, null, 1)], { type: 'application/json' }));
    a.download = 'mykneescore-debug.json'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  const off = el('button', 'dbg-btn', 'Turn off'); off.type = 'button'; off.addEventListener('click', () => { setDebug(false); location.reload(); });
  head.append(title, find, clear, save, off);
  const note = el('p', 'dbg-note', 'Every call this page makes, and the data after decryption. Kept in this page only; tokens are masked. ');
  const more = el('a', null, 'Requests to Google'); more.href = '/admin/requests.html'; note.append(more);
  list = el('div', 'dbg-list');
  panel.append(head, note, list);
  tab.addEventListener('click', () => {
    const open = panel.hidden; panel.hidden = !open; tab.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('dbg-open', open); if (open) draw();
  });
  document.body.append(tab, panel);
}

function draw() {
  if (!panel || panel.hidden) return;
  const shown = entries.filter((e) => !filter || JSON.stringify(e).toLowerCase().includes(filter));
  list.replaceChildren(...shown.map((e) => {
    const d = el('details', `dbg-item dbg-${e.kind}`); d.open = opened.has(e.id);
    d.addEventListener('toggle', () => { if (d.open) opened.add(e.id); else opened.delete(e.id); });
    if (e.kind === 'app') {
      d.append(el('summary', null, `${e.at} ms · ${e.label}`), block('Data (after decryption)', e.body));
    } else {
      let where = e.url; try { const u = new URL(e.url, location.href); where = u.host + u.pathname; } catch { /* as is */ }
      d.append(el('summary', null, `${e.at} ms · ${e.method} ${where} · ${e.status ?? '…'} · ${e.ms ?? '…'} ms`),
        block('URL', e.url), block('Request headers', e.reqHeaders), block('Request body', e.reqBody),
        block('Response headers', e.resHeaders || ''), block('Response body', e.resBody ?? '(reading…)'));
    }
    return d;
  }));
}

export function debugEntries() { return entries.slice(); }
