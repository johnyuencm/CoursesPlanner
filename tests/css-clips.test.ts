import { strict as assert } from "node:assert";
import test from "node:test";

import { classClips, clippedSelectors, styleClips } from "./css-clips";

// Each row is a mutant that a review used against the #147 guard. Keep every row when the finder changes.
test("the #147 clip finder gives the selector of each rule that clips overflow", () => {
  const rows: [css: string, selectors: string[]][] = [
    ["html { overflow-x: clip; }", ["html"]],
    [".app-shell { overflow-x: Clip; }", [".app-shell"]],
    [".app-shell { OVERFLOW:CLIP }", [".app-shell"]],
    [".app-shell { overflow: visible clip; }", [".app-shell"]],
    [".app-shell { overflow: clip visible; }", [".app-shell"]],
    [".app-shell { overflow-inline: clip; }", [".app-shell"]],
    [".app-shell { overflow-y: clip !important; }", [".app-shell"]],
    ["@media (max-width: 860px) { .app-shell { overflow: visible clip; } }", [".app-shell"]],
    [".app-shell { overflow-x: clip; & .x { color: red; } }", [".app-shell"]],
    [".app-shell { & .x { color: red; } overflow-x: clip; }", [".app-shell"]],
    [":is(main, .x), body { overflow-x: clip; }", [":is(main, .x)", "body"]],
    ["/* .app-shell { overflow-x: clip; } */ main { color: red; }", []],
    [".app-shell { overflow: var(--clip-mode); }", []],
    [".app-shell { text-overflow: clip; }", []],
    [".app-shell { overflow-clip-margin: 4px; }", []],
    [".app-shell { --overflow: clip; }", []],
    ['@import "tailwindcss"; .app-shell { overflow: hidden; }', []],
  ];
  for (const [css, selectors] of rows) assert.deepEqual(clippedSelectors(css), selectors, css);
});

test("the #147 clip finder reads Tailwind classes and inline styles", () => {
  for (const name of ["overflow-clip", "app-shell overflow-x-clip", "max-md:overflow-y-clip"]) assert.equal(classClips(name), true, name);
  for (const name of ["overflow-x-clipped", "text-ellipsis", "overflow-hidden"]) assert.equal(classClips(name), false, name);
  for (const style of ["overflow-x:clip", "color: red; overflow: visible Clip"]) assert.equal(styleClips(style), true, style);
  for (const style of ["text-overflow: clip", "overflow: hidden"]) assert.equal(styleClips(style), false, style);
});
