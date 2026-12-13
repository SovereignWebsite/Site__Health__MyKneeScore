// node tools/gen-questions.mjs: writes site/js/short-knee-score.mjs from site/index.html's form.
import { writeFileSync } from 'node:fs';
import { questionsFromPage } from './questions-from-page.mjs';

const q = questionsFromPage();
writeFileSync(new URL('../site/js/short-knee-score.mjs', import.meta.url),
  `// The Short Knee Score's ten questions, as the template's store expects them (type "choice", option values 10 to 0).
// Generated from site/index.html's own form by tools/gen-questions.mjs; tests/questions.test.mjs checks they still match.
export const questions = Object.freeze(${JSON.stringify(q, null, 1)});
`);
console.log(`wrote ${q.length} questions`);
