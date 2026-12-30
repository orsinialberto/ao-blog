import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const readJson = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const strokes = readJson("./strokes.json");

for (const locale of ["it", "en"]) {
  test(`the splash can write every letter of the hero in ${locale} (if not, run scripts/letter-strokes.py)`, () => {
    const { label, subtitle, byline } = readJson(`../../../i18n/messages/${locale}.json`).components.heroSection;
    const missing = (text: string, set: "title" | "hand") =>
      [...text.replaceAll(" ", "")].filter((char) => !strokes[set][char]?.length);
    assert.deepEqual(missing(label, "title"), []);
    assert.deepEqual(missing(`${subtitle}${byline}Alberto Orsini`, "hand"), []);
  });
}
