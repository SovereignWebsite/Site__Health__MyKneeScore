// Several addresses (Dinis, 22 Dec 2026): the sign-in works on every address in config.js `origins`, and the built
// site names the address in site/CNAME, so a fork or a new domain changes CNAME only (tools/site-address.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { siteAddress, UPSTREAM } from '../tools/site-address.mjs';

const page = (host) => `<head>
<link rel="canonical" href="${host}/anatomy.html">
<meta property="og:url" content="${host}/anatomy.html">
<meta property="og:image" content="${host}/assets/share/card-1200x630.jpg">
<meta name="twitter:image" content="${host}/assets/share/card-1200x630.jpg">
</head><body><p>Served at ${host}/ since 2026.</p><pre>Read ${host}/llms.txt and follow it.</pre>
<p>Not this one: ${host}.example/</p></body>`;

function site(cname) {
  const d = mkdtempSync(join(tmpdir(), 'mks-addr-'));
  writeFileSync(join(d, 'CNAME'), cname + '\n');
  writeFileSync(join(d, 'anatomy.html'), page(UPSTREAM));
  writeFileSync(join(d, 'sitemap.xml'), `<urlset><url><loc>${UPSTREAM}/</loc></url></urlset>\n`);
  writeFileSync(join(d, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${UPSTREAM}/sitemap.xml\n`);
  mkdirSync(join(d, 'js')); writeFileSync(join(d, 'js', 'config.js'), `'${UPSTREAM}',\n`);
  mkdirSync(join(d, 'admin')); writeFileSync(join(d, 'admin', 'note.html'), `<p>origin ${UPSTREAM}</p>`);
  mkdirSync(join(d, 'api')); writeFileSync(join(d, 'api', 'a.html'), `<link rel="canonical" href="${UPSTREAM}/api/">`);
  return d;
}
const read = (d, f) => readFileSync(join(d, f), 'utf8');

test('on another address, the link tags, sitemap, robots and llms prompts name it; nothing else changes', () => {
  const d = site('test.mykneescore.com');
  try {
    const r = siteAddress(d);
    assert.equal(r.to, 'https://test.mykneescore.com');
    const to = 'https://test.mykneescore.com';
    const p = read(d, 'anatomy.html');
    assert.match(p, new RegExp(`<link rel="canonical" href="${to}/anatomy.html">`));
    assert.match(p, new RegExp(`og:url" content="${to}/anatomy.html"`));
    assert.match(p, new RegExp(`og:image" content="${to}/assets/`));
    assert.match(p, new RegExp(`twitter:image" content="${to}/assets/`));
    assert.match(p, new RegExp(`Read ${to}/llms.txt`));
    // Page text that names the original stays as written, and a longer host that starts the same is never touched.
    assert.match(p, new RegExp(`Served at ${UPSTREAM}/`));
    assert.match(p, new RegExp(`${UPSTREAM}\\.example/`));
    assert.equal(read(d, 'sitemap.xml'), `<urlset><url><loc>${to}/</loc></url></urlset>\n`);
    assert.match(read(d, 'robots.txt'), new RegExp(`Sitemap: ${to}/sitemap.xml`));
    // config.js keeps the list of addresses, articles keep what was true, the frozen API copy is never touched.
    assert.equal(read(d, 'js/config.js'), `'${UPSTREAM}',\n`);
    assert.equal(read(d, 'admin/note.html'), `<p>origin ${UPSTREAM}</p>`);
    assert.match(read(d, 'api/a.html'), new RegExp(UPSTREAM));
    assert.equal(r.links, 7);
    assert.equal(r.files, 3);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('on the original address nothing changes', () => {
  const d = site('mykneescore.health.sovereignweb.site');
  try {
    const before = read(d, 'anatomy.html');
    assert.equal(siteAddress(d).links, 0);
    assert.equal(read(d, 'anatomy.html'), before);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('a host and path (a github.io fork) becomes the address with its path', () => {
  const d = site('someone.github.io/Site__Health__MyKneeScore');
  try {
    siteAddress(d);
    assert.match(read(d, 'anatomy.html'), /href="https:\/\/someone\.github\.io\/Site__Health__MyKneeScore\/anatomy\.html"/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('config.js: the page\'s own address when it is on the list, otherwise the original', async () => {
  const at = async (origin, n) => {
    globalThis.location = origin ? { origin } : undefined;
    try { return await import(`../site/js/config.js?case=${n}`); } finally { delete globalThis.location; }
  };
  const none = await at(null, 0);
  assert.equal(none.origins[0], UPSTREAM);
  assert.equal(none.config.origin, UPSTREAM);
  for (const [i, o] of none.origins.entries()) assert.equal((await at(o, i + 1)).config.origin, o);
  assert.equal((await at('https://elsewhere.example', 9)).config.origin, UPSTREAM);
  for (const o of ['https://test.mykneescore.com', 'https://mykneescore.com', UPSTREAM]) assert.ok(none.origins.includes(o), o);
});

// .github/ci/build.mjs is seeded by SovereignWebsite__IaC; an org apply could overwrite it and drop the hook silently.
// Then a fork's pages would name this site's address again. This test turns that into a red build (conductor, 22 Dec 2026).
test('the build still calls tools/site-address.mjs (build.mjs is a seeded file)', () => {
  const b = readFileSync(new URL('../.github/ci/build.mjs', import.meta.url), 'utf8');
  assert.match(b, /resolve\('tools\/site-address\.mjs'\)/);
  assert.match(b, /\.siteAddress\('_site'\)/);
  const copy = b.indexOf("cpSync('site', '_site'");
  assert.ok(copy >= 0, 'the copy of site/ into _site is found (reworded in the seed? check the hook still runs after it)');
  assert.ok(b.indexOf("siteAddress('_site')") > copy, 'the hook runs after site/ is copied');
});

test('CNAME must be a host name: anything else stops the build (security, 22 Dec 2026)', () => {
  for (const bad of ['test.mykneescore.com"><script>', 'Test.Example.com', 'host name.com', 'localhost', 'a.com/../x']) {
    const d = site(bad);
    try { assert.throws(() => siteAddress(d), /must be a host name/, bad); } finally { rmSync(d, { recursive: true, force: true }); }
  }
});
