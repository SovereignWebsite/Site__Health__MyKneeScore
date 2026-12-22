// The site's own address in the built site (_site), from site/CNAME. The pages in site/ name the original address
// (UPSTREAM below) in their canonical, og:url, og:image and twitter:image tags, the sitemap, robots.txt, llms.txt and
// the prompts on /agents/. When CNAME names another host (a fork, a test address, or this site after a move), those
// addresses become https://<CNAME> in _site only, so the files in site/ stay the same in every copy and an upstream
// release merges into a fork without conflicts: a fork changes site/CNAME (and robots.txt for a test address), nothing
// else. Other mentions of the original address are left as they are on purpose: js/config.js (the list of addresses
// the sign-in works on), the change articles (what was true when they were written), the policy and agents.json.
// Called by .github/ci/build.mjs after it copies site/ (Dinis, 22 Dec 2026: "make this process of keeping separate
// forks (with separate domains) more in sync (so that we don't get major conflicts)").
//   node tools/site-address.mjs [_site]
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

export const UPSTREAM = 'https://mykneescore.health.sovereignweb.site';
// The address followed by a path, a quote, a space, <, ), # or ? or the end: never a longer host that starts the same.
const ADDRESS = new RegExp(UPSTREAM.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=[/"\'\\s<)#?]|$)', 'g');
// In pages, only these: the link preview and canonical tags, and the "Read <address>/llms.txt" prompts.
const TAGS = /<link\b[^>]*\brel="canonical"[^>]*>|<meta\b[^>]*\b(?:property|name)="(?:og:url|og:image|twitter:image)"[^>]*>|Read https:\/\/[^\s<]+\/llms\.txt/gi;
// Whole files that only describe this copy of the site.
const WHOLE = ['sitemap.xml', 'robots.txt', 'llms.txt'];

export function addressOf(dir) {
  const f = join(dir, 'CNAME');
  const cname = existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n')[0].trim().replace(/\/+$/, '') : '';
  if (!cname) return '';
  // A host name, optionally with a path of plain segments (a github.io fork): nothing else is written into the pages.
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/.test(cname)) throw new Error(`site/CNAME must be a host name (and optional path), not: ${cname.slice(0, 80)}`);
  return `https://${cname}`;
}

export function siteAddress(dir = '_site') {
  const to = addressOf(dir);
  if (!to || to === UPSTREAM) return { to: to || UPSTREAM, files: 0, links: 0 };
  let files = 0, links = 0;
  const swap = (s) => s.replace(ADDRESS, () => (links++, to));
  const write = (f, s, out) => { if (out !== s) { writeFileSync(f, out); files++; } };
  for (const name of WHOLE) {
    const f = join(dir, name);
    if (existsSync(f)) { const s = readFileSync(f, 'utf8'); write(f, s, swap(s)); }
  }
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) {
    const f = join(d, e.name);
    if (e.isDirectory()) { if (relative(dir, f).split('\\').join('/') !== 'api') walk(f); continue; }
    if (!e.name.endsWith('.html')) continue;
    const s = readFileSync(f, 'utf8'); write(f, s, s.replace(TAGS, swap));
  } };
  walk(dir);
  return { to, files, links };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const r = siteAddress(process.argv[2] || '_site');
  console.log(r.links ? `site address: ${r.links} addresses in ${r.files} files now name ${r.to}` : `site address: ${r.to}, nothing to change`);
}
