// My Knee Score's site configuration for the reused template modules (Site__Template__Health-Check, pinned in README).
// No secrets belong here: an OAuth client ID is public by design. clientId is this site's own Web client
// "health-mykneescore" in the sovereign-web-platform project, origin https://mykneescore.health.sovereignweb.site,
// created by Dinis on 13 Dec 2026 (recorded in Site__Agent__GCP 4e7b09a clients.json). Off this origin the Google Drive
// panel stays hidden and the page works exactly as the original.
export const config = Object.freeze({
  mode: 'google',
  origin: 'https://mykneescore.health.sovereignweb.site',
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
