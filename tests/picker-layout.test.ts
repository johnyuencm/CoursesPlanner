import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

test("the Add course dialog scrolls as one, so the selection lines cannot collapse the result list (#386)", () => {
  // .picker-body is a scrolling grid and .picker-results scrolls too, so its automatic minimum is 0: on a phone the row shrank to 2 px.
  // Rows of max-content height keep the list; the dialog body scrolls instead. The live proof is artifacts/issue-386/walk.cjs.
  const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
  // The last grid-auto-rows of all .picker-body rules wins, so a later rule that cancels it fails here.
  const rows = [...css.matchAll(/\.picker-body[^{}]*\{([^}]*)\}/g)].flatMap((rule) => [...rule[1].matchAll(/grid-auto-rows:\s*([^;}]+)/g)].map((match) => match[1].trim()));
  assert.equal(rows.at(-1), "max-content");
});
