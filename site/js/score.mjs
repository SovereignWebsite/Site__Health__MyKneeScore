// The Short Knee Score, worked out exactly as the page's own finish() does (site/js/home-quiz.js), for scores read back
// from Drive. tests/questions.test.mjs checks these weights against the page's. Do not change the arithmetic.
export const WEIGHTS = Object.freeze({ q1: 15, q2: 7, q3: 7, q4: 10, q5: 10, q6: 8, q7: 8, q8: 10, q9: 12, q10: 13 });

export function scoreOf(answers) {
  let total = 0;
  for (const [q, w] of Object.entries(WEIGHTS)) total += Math.round(Number(answers[q]) * 2) * w;
  return Math.floor(total / 20) + (total % 20 >= 10 ? 1 : 0);
}

// The page's own bands (home-quiz.js), for saved results. tests/questions.test.mjs checks them against the page.
export const BANDS = Object.freeze([
  { min: 85, name: 'Optimal (85–100)', level: 'good', advice: 'Your knee is working well. Keep active, keep your legs strong, and retest if anything changes.' },
  { min: 70, name: 'Good (70–84)', level: 'good', advice: 'Your knee works well most of the time. Start a structured strengthening programme for six weeks, then retest.' },
  { min: 60, name: 'Fair (60–69)', level: 'fair', advice: 'Your knee is limiting you. Book a review with a physiotherapist or GP to discuss supervised rehabilitation and, if appropriate, an injection.' },
  { min: 0, name: 'Pay attention (0–59)', level: 'poor', advice: 'This is affecting your daily life quite significantly. You may require a specialist review and possibly some imaging such as an MRI scan.' },
]);
export const bandOf = (score) => BANDS.find((b) => score >= b.min);
