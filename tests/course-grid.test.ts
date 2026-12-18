// The course card grid of /courses: its column count at each viewport width, read from app/globals.css (#246).
// The live proof docs/reviews/2026-12-16-issue246-live-proof.cjs measures the card footer rows in a real browser.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { plainCss } from "./css-clips";

/**
 * The column count of .course-grid at a viewport width. The rules apply in file order: the top-level rule, then each
 * "@media (max-width: Npx)" block that matches the width. Any other at-rule around a .course-grid column rule throws, so a new form fails loudly.
 */
function courseGridColumns(css: string, width: number): number {
  let columns = 0;
  const open: string[] = [];
  // plainCss masks the braces in a CSS string, so only real braces split the rules (review 2026-12-18 0131, F1).
  const parts = plainCss(css).split(/([{}])/);
  for (let index = 0; index < parts.length - 1; index += 2) {
    const [text, brace] = [parts[index].trim(), parts[index + 1]];
    if (brace === "{") { open.push(text); continue; }
    const selectors = (open.at(-1) ?? "").split(",").map((selector) => selector.trim());
    const value = /(?:^|;)\s*grid-template-columns\s*:\s*([^;]+)/.exec(text)?.[1].trim();
    // The reader knows only grid-template-columns. A shorthand would set the columns without it, so it throws (review 2026-12-16 2152, finding 2).
    if (selectors.includes(".course-grid") && /(?:^|;)\s*grid(?:-template)?\s*:/.test(text)) throw new Error(`The column reader cannot read a grid shorthand on .course-grid: ${text}`);
    if (value && selectors.includes(".course-grid")) {
      const matches = open.slice(0, -1).every((prelude) => {
        const max = /^@media\s*\(max-width:\s*(\d+)px\)$/.exec(prelude)?.[1];
        if (!max) throw new Error(`The column reader cannot read this at-rule around .course-grid: ${prelude}`);
        return width <= Number(max);
      });
      // "repeat(3, minmax(0, 1fr))" is 3 columns. Otherwise each top-level track is one column ("1fr 1fr", "minmax(0, 1fr) 2fr").
      if (matches) columns = value.startsWith("repeat(") ? Number(/^repeat\((\d+),/.exec(value)?.[1]) : value.split(/\s+(?![^(]*\))/).length;
    }
    open.pop();
  }
  return columns;
}

test("the course grid has 2 columns up to 1379 px, so no card footer wraps to 3 rows (#246)", () => {
  const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
  const columns = (width: number) => courseGridColumns(css, width);
  // Above 1180 px the sidebar (255 px) and the rail (320 px) stay. With 3 columns, the card content box is 136 px at 1181 px
  // and 192 px at 1358 px. For 2 footer rows the page font needs 170 px, and DejaVu Sans, the widest font measured, needs 190 px.
  // A classic scrollbar (15 to 17 px) makes the box smaller: 188.8 to 189.5 px at 1366 px, and 193 px or more at 1380 px.
  for (const width of [1181, 1280, 1358, 1366, 1379]) assert.equal(columns(width), 2, `${width} px`);
  // The other widths keep their columns.
  for (const width of [1380, 1440, 1920]) assert.equal(columns(width), 3, `${width} px`);
  for (const width of [621, 768, 1024, 1180]) assert.equal(columns(width), 2, `${width} px`);
  for (const width of [320, 390, 620]) assert.equal(columns(width), 1, `${width} px`);
});

test("a brace in a CSS string does not open or close a rule for the column reader (review 2026-12-18 0131, F1)", () => {
  const css = `.x::after { content: "{"; }\n.course-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }\n@media (max-width: 1379px) { .course-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }`;
  assert.equal(courseGridColumns(css, 1280), 2);
  assert.equal(courseGridColumns(css, 1440), 3);
});
