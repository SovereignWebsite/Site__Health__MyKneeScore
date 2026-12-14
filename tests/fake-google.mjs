// Google stand-in for tests: copied unchanged from Site__Template__Health-Check 43c1a09 tests/google-store.test.mjs (fakeGoogle).
// No network: tokens, userinfo, Drive app data and Sheets are answered in memory.
import assert from 'node:assert/strict';
export function fakeGoogle({ grant = (scope) => scope, account = () => 'synthetic-sub-0001' } = {}) {
  const log = { tokenRequests: [], fetches: [], revoked: [] };
  const tokens = new Map(); // token -> account sub
  const files = new Map(); // app data: id -> { name, content }
  const sheets = new Map(); // spreadsheet id -> rows
  const titles = new Map(); // spreadsheet id -> title
  let n = 0, ids = 0;
  const gis = {
    initTokenClient(cfg) {
      return { requestAccessToken() {
        log.tokenRequests.push({ scope: cfg.scope, include_granted_scopes: cfg.include_granted_scopes, client_id: cfg.client_id });
        const t = `token-${++n}`;
        tokens.set(t, account(n));
        cfg.callback({ access_token: t, expires_in: 3599, scope: grant(cfg.scope), token_type: 'Bearer' });
      } };
    },
    revoke(t, done) { log.revoked.push(t); tokens.delete(t); done?.(); },
  };
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });
  const fetch = async (url, init = {}) => {
    const u = new URL(url);
    const auth = new Headers(init.headers).get('Authorization') || '';
    const method = init.method || 'GET';
    log.fetches.push({ url, method, auth, body: init.body });
    const who = tokens.get(auth.replace(/^Bearer /, ''));
    if (!who) return json({ error: { code: 401, message: 'invalid token' } }, 401);
    const path = decodeURIComponent(u.pathname);
    if (path === '/oauth2/v3/userinfo') return json({ sub: who, email: `${who}@example.invalid`, name: 'Test Person 01' });
    if (path === '/drive/v3/files' && method === 'GET') {
      assert.equal(u.searchParams.get('spaces'), 'appDataFolder');
      const name = /^name = '([^']+)' and trashed = false$/.exec(u.searchParams.get('q'))[1];
      return json({ files: [...files].filter(([, f]) => f.name === name).map(([id, f]) => ({ id, name: f.name })) });
    }
    if (path.startsWith('/drive/v3/files/') && u.searchParams.get('alt') === 'media') return json(JSON.parse(files.get(path.split('/').pop()).content));
    if (path === '/upload/drive/v3/files' && method === 'POST') {
      const boundary = /boundary=(.+)$/.exec(new Headers(init.headers).get('Content-Type'))[1];
      const parts = init.body.split(`--${boundary}`).slice(1, 3).map((p) => p.split('\r\n\r\n')[1].replace(/\r\n$/, ''));
      const meta = JSON.parse(parts[0]);
      const id = `file-${++ids}`;
      files.set(id, { name: meta.name, parents: meta.parents, content: parts[1] });
      return json({ id, name: meta.name });
    }
    if (path.startsWith('/drive/v3/files/') && method === 'DELETE') { files.delete(path.split('/').pop()); return new Response(null, { status: 204 }); }
    if (path.startsWith('/upload/drive/v3/files/') && method === 'PATCH') { files.get(path.split('/').pop()).content = init.body; return json({ id: path.split('/').pop() }); }
    if (path === '/v4/spreadsheets' && method === 'POST') {
      const id = `synthetic-sheet-${++ids}`;
      sheets.set(id, []);
      titles.set(id, JSON.parse(init.body || '{}')?.properties?.title);
      return json({ spreadsheetId: id, spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${id}` });
    }
    // Added here (not in the template's helper): the sheet metadata and the row delete that removeChecks uses.
    const meta = /^\/v4\/spreadsheets\/([^/:]+)$/.exec(path);
    if (meta && method === 'GET' && sheets.has(meta[1])) return json({ sheets: [{ properties: { sheetId: 0, title: 'data' } }] });
    const batch = /^\/v4\/spreadsheets\/([^/:]+):batchUpdate$/.exec(path);
    if (batch && method === 'POST' && sheets.has(batch[1])) {
      const rows = sheets.get(batch[1]);
      for (const r of JSON.parse(init.body).requests) {
        const d = r.deleteDimension.range; assert.equal(d.dimension, 'ROWS'); rows.splice(d.startIndex, d.endIndex - d.startIndex);
      }
      return json({ replies: [] });
    }
    const m = /^\/v4\/spreadsheets\/([^/]+)\/values\/(.+)$/.exec(path);
    if (m) {
      const rows = sheets.get(m[1]);
      if (m[2].endsWith(':append')) {
        assert.equal(u.searchParams.get('valueInputOption'), 'RAW');
        rows.push(...JSON.parse(init.body).values);
        return json({ updates: { updatedRows: 1 } });
      }
      if (m[2] === 'data!1:1') return json({ values: rows.slice(0, 1) });
      assert.equal(u.searchParams.get('valueRenderOption'), 'UNFORMATTED_VALUE');
      return json({ values: rows });
    }
    return json({ error: { code: 404, message: 'not found here' } }, 404);
  };
  return { log, env: { gis, fetch }, files, sheets, titles };
}
