// Usage events for sg-obs (js/sg-obs/v1.1.0/sg-obs.js). Names and values are fixed words or buckets, never an
// answer, a score, an id, an email or error text. Without the client (blocked, paused, Do Not Track) nothing happens.
export function obs(name, value) {
  try { return !!globalThis.SGObs?.event(name, value); } catch { return false; }
}
// A time as a bucket: 0-1s, 1-3s, 3-10s or 10s-plus.
export function bucket(ms) { return ms < 1000 ? '0-1s' : ms < 3000 ? '1-3s' : ms < 10000 ? '3-10s' : '10s-plus'; }
