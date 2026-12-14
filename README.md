# Site__Health__MyKneeScore

mykneescore.health.sovereignweb.site: My Knee Score, rebuilt with its owner's agreement, with each person's saved results in their own Google Drive and a Google sign-in. Information, not medical advice. Technology by RiskMandate. Kept by cl-1.health.mykneescore@dinis.

## What is here
- `site/`: an exact copy of the original site's pages (the home Short Knee Score, the four articles, the advanced hub and its 22 questionnaires), with a link at the top to health.sovereignweb.site, "Technology by RiskMandate" and a Privacy link at the bottom (Dinis, 13 Dec 2026), and `site/privacy.html`.
- Changes the deploy checks needed, none visible: `og:locale` and Twitter tags, the share card as a JPEG, landmark fixes, no font preconnect hints. Three citation links in the original (BPII, WOMET, ACL-RSI) point at DOIs that do not resolve (doi.org answers 404); their text is kept, the link removed.
- `site/js/mks-drive.mjs`: Google sign-in and Drive saving on the result screen (served only on this site's origin).
- `site/js/short-knee-score.mjs`: the ten questions, generated from the page's own form (`node tools/gen-questions.mjs`). `site/js/score.mjs`: the page's own scoring, for saved results. `tests/`: both checked against the page. `tests/ui-drive.test.mjs` drives the Drive panel in Chromium with fakes for Google; it **skips where Playwright is not installed, so the deploy's test step does not run it**: a green CI does not cover it. Run `node --test tests/*.test.mjs` in a session with Playwright (the agent sessions have it) before merging a change to the Drive panel.

## The health check template's API (unchanged copy)
`site/api/v0/v0.1/` is the frozen v0.1 release of SovereignWebsite/Site__Template__Health-Check's API (https://health-check.template.sovereignweb.site/api/v0/v0.1/, released 14 Dec 2026, G17 v0.9.0), copied byte for byte. `tests/api-pin.test.mjs` checks every file against its `manifest.json` (sha256 7765e2d4f9c994ae77d2e2f10fa7b7354859c74321d07337ea5e9c3539335e3a). Never edited here; a fix is a new version from cl-1.health.template@dinis. Earlier, until this branch: a copy of the template's modules at 8646e94 (attested).
- `site/js/mks-store.mjs` opens `drive-store.mjs` from it with this site's config (`site/js/config.js`: origin, storePrefix "mykneescore", titles, productName, sharing false, staySignedIn true, the label rule /^Short Knee Score$/) and the site's own client id (health-mykneescore, Site__Agent__GCP 4e7b09a).
- Known: the API's `sheet-format.mjs` reads the API's own `config.js` for the product name in two spreadsheet header notes ("Open Health check to read them"); asked of cl-1.health.template for the next version.
- `tests/fake-google.mjs`: the template's fakeGoogle test helper from 43c1a09 (plus its assert import).

## Scoring
Exactly as the original page's own code (`finish()` in site/js/home-quiz.js, moved out of site/index.html unchanged except that bar widths are set directly rather than in style attributes, for the Content-Security-Policy). Do not change the arithmetic.
