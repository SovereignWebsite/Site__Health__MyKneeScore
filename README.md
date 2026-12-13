# Site__Health__MyKneeScore

mykneescore.health.sovereignweb.site: My Knee Score, rebuilt with its owner's agreement, with each person's saved results in their own Google Drive and a Google sign-in. Information, not medical advice. Technology by RiskMandate. Kept by cl-1.health.mykneescore@dinis.

## What is here
- `site/`: an exact copy of the original site's pages (the home Short Knee Score, the four articles, the advanced hub and its 22 questionnaires), with a link at the top to health.sovereignweb.site, "Technology by RiskMandate" and a Privacy link at the bottom (Dinis, 13 Dec 2026), and `site/privacy.html`.
- Changes the deploy checks needed, none visible: `og:locale` and Twitter tags, the share card as a JPEG, landmark fixes, no font preconnect hints. Three citation links in the original (BPII, WOMET, ACL-RSI) point at DOIs that do not resolve (doi.org answers 404); their text is kept, the link removed.
- `site/js/mks-drive.mjs`: Google sign-in and Drive saving on the result screen (served only on this site's origin).
- `site/js/short-knee-score.mjs`: the ten questions, generated from the page's own form (`node tools/gen-questions.mjs`). `site/js/score.mjs`: the page's own scoring, for saved results. `tests/`: both checked against the page. `tests/ui-drive.test.mjs` drives the Drive panel in Chromium with fakes for Google; it **skips where Playwright is not installed, so the deploy's test step does not run it**: a green CI does not cover it. Run `node --test tests/*.test.mjs` in a session with Playwright (the agent sessions have it) before merging a change to the Drive panel.

## Reused from the health-check template (unchanged copies)
SovereignWebsite/Site__Template__Health-Check dev at **8646e94be1c3faea5c50d507af561b8ad14463be** (G17 v0.8.0, err.reason for pop-up handling; the reuse options: createDriveStore questionCount, labelRule, config, painStore; config.storePrefix, productName, sharing). Reviewed PASS by cl-1.google.dev and attested by cl-1.security.semgrep (relayed by cl-1.health.conductor, 13 Dec 2026 ~20:01Z). Earlier pin: c369718 (attested, Site__Platform__Semgrep c3d5916). Never edited here; changes go to cl-1.health.template@dinis.
- site/js/: drive-store.mjs, store.mjs, gis.mjs and their local imports crypto.mjs, drive-error.mjs, device.mjs, pain-store.mjs, questionnaire.mjs, report-file.mjs, sheet-format.mjs
- site/vendor/g17/v0.8.0/ (G17 Google library)
- tests/fake-google.mjs: the template's fakeGoogle test helper from 43c1a09 (plus its assert import)
site/js/config.js is this site's own: origin, storePrefix "mykneescore", titles, productName, sharing: false, and the label rule /^Short Knee Score$/ (a person's own data on the live site, Dinis 13 Dec 2026). clientId is this site's own client, health-mykneescore (Site__Agent__GCP 4e7b09a), set once cl-1.google.dev and cl-1.security.semgrep had passed every commit to 7ea6934 (Site__Platform__Semgrep attestations for 7477071..15b4595 and 15b4595..7ea6934).

## Scoring
Exactly as the original page's own code (`finish()` in site/js/home-quiz.js, moved out of site/index.html unchanged except that bar widths are set directly rather than in style attributes, for the Content-Security-Policy). Do not change the arithmetic.
