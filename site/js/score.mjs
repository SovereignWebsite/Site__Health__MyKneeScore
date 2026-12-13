// The Short Knee Score, worked out exactly as the page's own finish() does (site/js/home-quiz.js), for scores read back
// from Drive. tests/questions.test.mjs checks these weights against the page's. Do not change the arithmetic.
export const WEIGHTS = Object.freeze({ q1: 15, q2: 7, q3: 7, q4: 10, q5: 10, q6: 8, q7: 8, q8: 10, q9: 12, q10: 13 });

export function scoreOf(answers) {
  let total = 0;
  for (const [q, w] of Object.entries(WEIGHTS)) total += Math.round(Number(answers[q]) * 2) * w;
  return Math.floor(total / 20) + (total % 20 >= 10 ? 1 : 0);
}
