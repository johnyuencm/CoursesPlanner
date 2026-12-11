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
    // A nested rule clips the box of its own resolved selector, not the raw "& main" text (2026-12-10 review).
    [".app-shell { & main { overflow-x: clip; } }", [".app-shell main"]],
    [".app-shell { main { overflow-x: clip; } }", [".app-shell main"]],
    [".app-shell, body { & > main { overflow: clip; } }", [".app-shell > main", "body > main"]],
    [".a { .b & { overflow: clip; } }", [".b .a"]],
    [".app-shell { & { overflow: clip; } }", [".app-shell"]],
    [".app-shell { @media (max-width: 640px) { overflow-x: clip; } }", [".app-shell"]],
    ["@keyframes slide { from { overflow: clip; } }", []],
    // A comma inside parentheses or a string does not split the list; a brace in a string opens no rule.
    [":is(.nothing, :not(.board), main) { overflow-x: clip; }", [":is(.nothing, :not(.board), main)"]],
    ['[data-x="a,b"], main { overflow: clip; }', ['[data-x="a,b"]', "main"]],
    ['.icon::before { content: "{"; } main { overflow-x: clip; }', ["main"]],
    ['.icon::before { content: "}"; } .app-shell { & main { overflow-x: clip; } }', [".app-shell main"]],
    // 2026-12-11 review: Tailwind at-rules, "&" after a compound or in a string, @scope, a comment mark in a string.
    [".app-shell { @variant max-md { overflow-x: clip; } }", [".app-shell"]],
    [".app-shell { @apply max-md:overflow-x-clip; }", [".app-shell"]],
    ["@utility clip-x { overflow-x: clip; }", ['[class*="clip-x"]']],
    ["@utility clip-* { overflow: clip; }", ['[class*="clip-"]']],
    ["main { .is-loading& { overflow: clip; } }", [".is-loading:is(main)"]],
    ["main { &.is-loading { overflow: clip; } }", ["main.is-loading"]],
    ['.app-shell { [title="A&B"] { overflow: clip; } }', ['.app-shell [title="A&B"]']],
    ["@scope (.board) { :scope { overflow: clip; } }", [".board"]],
    ["@scope (.board) { main { overflow: clip; } }", [".board main"]],
    ['.x::before { content: "/*"; } html { overflow-x: clip; } /* note */', ["html"]],
    ['[data-x="a{b"], main { overflow: clip; }', ['[data-x="a{b"]', "main"]],
  ];
  for (const [css, selectors] of rows) assert.deepEqual(clippedSelectors(css), selectors, css);
  // An at-rule that the finder cannot read fails loudly, not with no selector (2026-12-11 review).
  assert.throws(() => clippedSelectors(".app-shell { @unknown-rule x { overflow: clip; } }"), /@unknown-rule x/);
  assert.deepEqual(clippedSelectors("@font-face { font-family: x; } @keyframes k { to { overflow: clip; } }"), []);
});

test("the #147 clip finder reads Tailwind classes and inline styles", () => {
  const clipClasses = [
    "overflow-clip", "app-shell overflow-x-clip", "max-md:overflow-y-clip",
    // Important modifiers, arbitrary variants and arbitrary properties (2026-12-10 review).
    "!overflow-x-clip", "overflow-x-clip!", "min-[640px]:overflow-x-clip", "max-[860px]:overflow-clip",
    "[&>main]:overflow-clip", "[&:hover]:overflow-clip", "[overflow-x:clip]", "md:[overflow:visible_clip]",
    // Nested brackets in an arbitrary variant (2026-12-11 review).
    "[&[data-mobile]]:overflow-x-clip", "has-[[open]]:overflow-x-clip",
  ];
  for (const name of clipClasses) assert.equal(classClips(name), true, name);
  for (const name of ["overflow-x-clipped", "text-ellipsis", "overflow-hidden", "[overflow-x:clipped]", "[text-overflow:clip]", "[overflow:hidden]"]) {
    assert.equal(classClips(name), false, name);
  }
  for (const style of ["overflow-x:clip", "color: red; overflow: visible Clip", "overflow:clip/*x*/", "/* a */overflow: clip"]) {
    assert.equal(styleClips(style), true, style);
  }
  for (const style of ["text-overflow: clip", "overflow: hidden", "overflow: hidden /* clip */"]) assert.equal(styleClips(style), false, style);
});
