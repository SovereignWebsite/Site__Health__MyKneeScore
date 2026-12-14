// Reads the Short Knee Score's ten questions from site/index.html's own form (the copy of the original page), so the
// questions saved to Drive can never drift from the questions shown. Used by tools/gen-questions.mjs and the tests.
import { readFileSync } from 'node:fs';

export function questionsFromPage(html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8')) {
  const form = html.slice(html.indexOf('id="kneeForm"'), html.indexOf('id="qAbout"'));
  return form.split('<div class="q-slide').slice(1).map((slide) => {
    const text = slide.match(/class="q-title"[^>]*>([\s\S]*?)<\//)[1].replace(/<[^>]+>/g, '').trim();
    const topic = (slide.match(/class="q-topic"[^>]*>([^<]*)</) || [])[1]?.trim();
    const opts = [...slide.matchAll(/<input type="radio" name="(q\d+)" id="q\d+[a-e]" value="([^"]+)">\s*<label for="q\d+[a-e]">([^<]+)<\/label>/g)];
    return { id: opts[0][1], text, topic, type: 'choice', options: opts.map((m) => ({ value: Number(m[2]), label: m[3].trim() })) };
  });
}
