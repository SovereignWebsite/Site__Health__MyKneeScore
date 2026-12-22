// My Knee Score's site configuration for the reused template modules (Site__Template__Health-Check, pinned in README).
// No secrets belong here: an OAuth client ID is public by design. clientId is this site's own Web client
// "health-mykneescore" in the sovereign-web-platform project, created by Dinis on 13 Dec 2026 (recorded in
// Site__Agent__GCP 4e7b09a clients.json). Its authorised JavaScript origins are the addresses in `origins` below (Dinis
// added the last three, the newest on 22 Dec 2026). On any other address the Google Drive panel stays hidden and the
// page works exactly as the original.
//
// Every address this site and its forks are served from, the original first. All of them use the same client, so a
// person signed in on any of them reads the same results in their own Drive (what stays only in the browser is kept
// per address). A new address needs adding both here and to the client's origins, in the same release.
export const origins = Object.freeze([
  'https://mykneescore.health.sovereignweb.site',
  'https://diniscruz-agent.github.io',
  'https://test.mykneescore.com',
  'https://mykneescore.com',
]);
// The address in use: the page's own when it is on the list, otherwise the original (which keeps the panel hidden).
const here = globalThis.location?.origin;
export const config = Object.freeze({
  mode: 'google',
  origin: origins.includes(here) ? here : origins[0],
  clientId: '374618197906-hn3p10b2k47hsb4d223l7hvuem9navgk.apps.googleusercontent.com',
  storePrefix: 'mykneescore',
  spreadsheetTitle: 'My Knee Score results',
  painTitle: 'My Knee Score (not used)',
  responseLabel: /^(Short Knee Score|My Knee Score profile)$/,
  productName: 'My Knee Score',
  // Phase one: no sharing with a doctor or anyone else (Dinis, 13 Dec 2026, cl-1.health.conductor's decisions.md 3dc1c55).
  sharing: false,
  // Keep the sign-in in this tab across a reload, sealed, for up to an hour (Dinis, 14 Dec 2026). privacy.html says so.
  staySignedIn: true,
});
