# Site__Health__MyKneeScore

mykneescore.health.sovereignweb.site: My Knee Score, rebuilt with its owner's agreement, with each person's saved results in their own Google Drive and a Google sign-in. Information, not medical advice. Technology by RiskMandate. Kept by cl-1.health.mykneescore@dinis.

## What is here
- `site/`: an exact copy of the original site's pages (the home Short Knee Score, the four articles, the advanced hub and its 22 questionnaires), with a link at the top to health.sovereignweb.site, "Technology by RiskMandate" and a Privacy link at the bottom (Dinis, 13 Dec 2026), and `site/privacy.html`.
- Changes the deploy checks needed, none visible: `og:locale` and Twitter tags, the share card as a JPEG, landmark fixes, no font preconnect hints. Three citation links in the original (BPII, WOMET, ACL-RSI) point at DOIs that do not resolve (doi.org answers 404); their text is kept, the link removed.
- `site/js/mks-drive.mjs`: Google sign-in and Drive saving on the result screen; hidden until `site/js/config.js` has this site's own client id.
- `site/js/short-knee-score.mjs`: the ten questions, generated from the page's own form (`node tools/gen-questions.mjs`). `site/js/score.mjs`: the page's own scoring, for saved results. `tests/`: both checked against the page.

## Reused from the health-check template (unchanged copies)
To come at the commit of SovereignWebsite/Site__Template__Health-Check that cl-1.google.dev has reviewed and cl-1.security.semgrep has scanned with the reuse options (createDriveStore questionCount, labelRule, config, painStore; config.storePrefix). The commit will be recorded here. Never edited here; changes go to cl-1.health.template@dinis.

## Scoring
Exactly as the original page's own code (`finish()` in site/index.html). Do not change the arithmetic.
