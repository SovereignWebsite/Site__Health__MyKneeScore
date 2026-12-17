// Plain words for each kind of request this site makes to Google, for the status line, the debug panel and
// /admin/requests.html (Dinis, 17 Dec 2026: "I want to see all these requests and what exactly is being done").
// Pure: no state, no storage. Input is the host, the path (cleaned or not), the method and, for a Drive file read,
// the app data file's name when the page has seen it in a listing. Never a token, a body or a cell.
const FILES = [
  [/-data-key\.json$/, 'your data key'],
  [/-key\.json$/, 'the older passphrase key (checked, not used)'],
  [/-pains-config\.json$/, 'the pains settings (not used here)'],
  [/-config\.json$/, 'the settings file that points to your spreadsheet'],
  [/\.sheet\.paper\.json$/, 'the paper scores sheet pointer'],
  [/\.sheet\.about\.json$/, 'the "about you" sheet pointer'],
  [/\.sheet\.profile\.json$/, 'the earlier profile sheet pointer'],
];
export function fileWords(name) {
  for (const [re, words] of FILES) if (re.test(name || '')) return words;
  return 'a file in the app data folder';
}
// name: for a Drive listing, the file name searched for; for a file read, the file's name if known. method '' means
// not known (the browser's resource timings on /admin/requests.html do not give it).
export function stepOf(host, path, method = 'GET', name = '') {
  const m = String(method ?? '').toUpperCase(), p = String(path || '');
  if (!m && /^\/drive\/v3\/files\/[^/]+$/.test(p)) return 'Read or delete a file in the app data folder';
  if (!m && /\/values\//.test(p) && !/:append$/.test(p)) return 'Read the rows (or write to the spreadsheet)';
  if (/userinfo/.test(p)) return 'Check who is signed in';
  if (/\/revoke/.test(p) || /oauth2\.googleapis\.com/.test(host) && /revoke/.test(p)) return 'Sign out at Google';
  if (/^\/drive\/v3\/files\/?$/.test(p) && (m === 'GET' || !m)) return `Find ${fileWords(name)}`;
  if (/^\/drive\/v3\/files\/[^/]+$/.test(p) && m === 'GET') return `Read ${fileWords(name)}`;
  if (/^\/drive\/v3\/files\/[^/]+$/.test(p) && m === 'DELETE') return 'Delete a file in the app data folder';
  if (/^\/upload\/drive\/v3\/files\/?$/.test(p) && (m === 'POST' || !m)) return `Create ${fileWords(name)}`;
  if (/^\/upload\/drive\/v3\/files\/[^/]+$/.test(p)) return `Update ${fileWords(name)}`;
  if (/^\/v4\/spreadsheets\/?$/.test(p) && (m === 'POST' || !m)) return 'Create a spreadsheet';
  if (/^\/v4\/spreadsheets\/[^/]+:batchUpdate$/.test(p)) return 'Delete a row';
  if (/^\/v4\/spreadsheets\/[^/]+$/.test(p)) return "Read the spreadsheet's tabs";
  if (/:append$/.test(p)) return 'Write the new row';
  if (/\/values\//.test(p) && m === 'GET') return /!1:1$/.test(decodeURIComponent(p)) ? 'Read the header row' : 'Read the rows';
  if (/\/values\//.test(p)) return 'Write to the spreadsheet';
  if (/gsi\/client/.test(p)) return "Load Google's sign-in script";
  return 'Other request to Google';
}
// The kind of a step, for colours on /admin/requests.html: sign-in, finding a file, reading a file, reading rows,
// writing, or other.
export function kindOf(step) {
  const s = String(step || '');
  if (/signed in|Sign out|sign-in script/.test(s)) return 'sign';
  if (/^Find /.test(s)) return 'find';
  if (/^Read the (rows|header|spreadsheet)/.test(s)) return 'rows';
  if (/^Read /.test(s)) return 'read';
  if (/^(Write|Delete|Create|Update)/.test(s)) return 'write';
  return 'other';
}
// The same request made again in this page: method, host, path and step all equal to an earlier one.
export const sameRequest = (a, b) => a.method === b.method && a.host === b.host && a.path === b.path && a.step === b.step;
