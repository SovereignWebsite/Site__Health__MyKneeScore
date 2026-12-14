import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { questionsFromPage } from '../tools/questions-from-page.mjs';
import { questions } from '../site/js/short-knee-score.mjs';
import { scoreOf, BANDS, bandOf } from '../site/js/score.mjs';

test('the questions saved to Drive are the questions on the page', () => {
  const page = questionsFromPage();
  assert.equal(page.length, 10);
  assert.deepEqual(questions, page);
  for (const q of page) assert.deepEqual(q.options.map((o) => o.value), [10, 7.5, 5, 2.5, 0]);
});

test('the score kept with each Drive entry uses the page\'s own weights (js/home-quiz.js)', () => {
  const quiz = readFileSync(new URL('../site/js/home-quiz.js', import.meta.url), 'utf8');
  const block = quiz.match(/var weights = \{([\s\S]*?)\};/)[1];
  const pageWeights = Object.fromEntries([...block.matchAll(/(q\d+):\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]));
  assert.equal(Object.values(pageWeights).reduce((a, b) => a + b, 0), 100);
  const all = (v) => Object.fromEntries(Object.keys(pageWeights).map((k) => [k, v]));
  assert.equal(scoreOf(all(10)), 100);
  assert.equal(scoreOf(all(0)), 0);
  assert.equal(scoreOf(all(7.5)), 75);
  // A fictional mix: b,b,c,a,b,c,b,a,d,b. Worked by hand from the page's formula: 70.
  const mix = { q1: 7.5, q2: 7.5, q3: 5, q4: 10, q5: 7.5, q6: 5, q7: 7.5, q8: 10, q9: 2.5, q10: 7.5 };
  assert.equal(scoreOf(mix), 70);
  // Every single-answer change agrees with a direct computation from the page's weights.
  for (const k of Object.keys(pageWeights)) for (const v of [0, 2.5, 5, 7.5, 10]) {
    const a = { ...all(5), [k]: v };
    const t = Object.entries(a).reduce((s, [q, x]) => s + Math.round(x * 2) * pageWeights[q], 0);
    assert.equal(scoreOf(a), Math.floor(t / 20) + (t % 20 >= 10 ? 1 : 0));
  }
});

test('the bands kept with saved scores are the page\'s own (js/home-quiz.js)', () => {
  const quiz = readFileSync(new URL('../site/js/home-quiz.js', import.meta.url), 'utf8');
  const page = [...quiz.matchAll(/\{ min: (\d+),\s+name: "([^"]+)", advice: "([^"]+)"/g)].map((m) => ({ min: Number(m[1]), name: JSON.parse('"' + m[2] + '"'), advice: JSON.parse('"' + m[3] + '"') }));
  assert.equal(page.length, 4);
  assert.deepEqual(BANDS.map((b) => ({ min: b.min, name: b.name, advice: b.advice })), page);
  assert.equal(bandOf(85).name, page[0].name); assert.equal(bandOf(84).name, page[1].name);
  assert.equal(bandOf(60).name, page[2].name); assert.equal(bandOf(59).name, page[3].name); assert.equal(bandOf(0).name, page[3].name);
});
