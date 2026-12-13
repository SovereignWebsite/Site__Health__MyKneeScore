// My Knee Score's site configuration for the reused template modules (Site__Template__Health-Check, pinned in README).
// No secrets belong here: an OAuth client ID is public by design. clientId stays empty until Dinis creates this site's
// own Web client in the sovereign-web-platform project (cl-1.gcp's advice); while it is empty, or off this origin, the
// Google Drive panel stays hidden and the page works exactly as the original.
export const config = Object.freeze({
  mode: 'google',
  origin: 'https://mykneescore.health.sovereignweb.site',
  clientId: '',
  storePrefix: 'mykneescore',
  spreadsheetTitle: 'My Knee Score results',
  painTitle: 'My Knee Score (not used)',
  responseLabel: /^Short Knee Score$/,
  productName: 'My Knee Score',
  // Phase one: no sharing with a doctor or anyone else (Dinis, 13 Dec 2026, cl-1.health.conductor's decisions.md 3dc1c55).
  sharing: false,
});
