// The overflow clip finder of the #147 guard (tests/planner-page.test.ts). Its own mutant table is tests/css-clips.test.ts,
// so a later rewrite cannot lose a case that only a PR body named (the 2026-12-08 and 2026-12-09 reviews).

/** True when an overflow value has a whole "clip" keyword. CSS keywords ignore case; "var(--clip-mode)" does not clip. */
export function valueClips(value: string): boolean {
  return value.replace(/!important/i, "").trim().split(/\s+/).some((word) => word.toLowerCase() === "clip");
}

/** The value of an overflow longhand or shorthand declaration; undefined for any other property (text-overflow too). */
function overflowValue(declaration: string): string | undefined {
  return /^\s*overflow(?:-[a-z]+)?\s*:(.*)$/is.exec(declaration)?.[1];
}

/** CSS comments removed, and the braces and semicolons inside strings, so neither opens, closes or ends a rule. */
function plainCss(css: string): string {
  return css
    .replace(/\/\*[^]*?\*\//g, "")
    .replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, (text) => text.replace(/[{};]/g, ""));
}

/** A selector list split on its top-level commas only: not inside parentheses, brackets or strings. */
function selectorList(list: string): string[] {
  const selectors: string[] = [];
  let [depth, quote, start] = [0, "", 0];
  for (let index = 0; index < list.length; index++) {
    const char = list[index];
    if (quote) { if (char === "\\") index++; else if (char === quote) quote = ""; }
    else if (char === '"' || char === "'") quote = char;
    else if (char === "(" || char === "[") depth++;
    else if (char === ")" || char === "]") depth--;
    else if (char === "," && depth === 0) { selectors.push(list.slice(start, index).trim()); start = index + 1; }
  }
  return [...selectors, list.slice(start).trim()].filter(Boolean);
}

/** A nested selector against each parent selector: "&" takes the parent, and no "&" means a descendant. */
function nestedSelectors(prelude: string, parents: string[] | null): string[] {
  const own = selectorList(prelude);
  if (parents === null) return own;
  const wrap = (parent: string) => (/^[^\s>+~]+$/.test(parent) ? parent : `:is(${parent})`);
  return parents.flatMap((parent) =>
    own.map((selector) => (selector.includes("&") ? selector.replaceAll("&", wrap(parent)) : `${parent} ${selector}`)));
}

// A conditional group rule keeps the selector of its parent rule. Any other at-rule (@keyframes, @font-face) holds no box selector.
const GROUP_RULE = /^@(?:media|supports|container|layer|scope|starting-style)\b/i;

/**
 * Each selector of a rule that clips overflow. A brace stack gives each declaration the resolved selector of its own
 * rule, also in a nested rule ("& main { }", "main { }") or in a nested @media. A selector list splits only on
 * top-level commas, so ":is(main, .x)" stays one selector.
 */
export function clippedSelectors(css: string): string[] {
  const clipped: string[] = [];
  // Each open block: its selectors, null for a top-level group rule, or "skip" for an at-rule with no box selector.
  const open: (string[] | null | "skip")[] = [];
  const parts = plainCss(css).split(/([{};])/);
  for (let index = 0; index < parts.length; index += 2) {
    const [text, brace] = [parts[index], parts[index + 1]];
    const current = open.length ? open.at(-1)! : null;
    if (brace === "{") {
      const prelude = text.trim();
      if (current === "skip") open.push("skip");
      else if (prelude.startsWith("@")) open.push(GROUP_RULE.test(prelude) ? current : "skip");
      else open.push(nestedSelectors(prelude, current));
      continue;
    }
    const value = overflowValue(text);
    if (value !== undefined && Array.isArray(current) && valueClips(value)) clipped.push(...current);
    if (brace === "}") open.pop();
  }
  return clipped;
}

/**
 * True when a class list has a Tailwind overflow clip class: "overflow-x-clip", also with variants ("max-md:",
 * "min-[640px]:", "[&>main]:") or the important mark ("!overflow-clip", "overflow-clip!"), or an arbitrary
 * property ("[overflow-x:clip]", "[overflow:visible_clip]").
 */
export function classClips(className: string): boolean {
  const variants = /^(?:(?:\[[^\]]*\]|[^\s:[\]])+:)*/;
  return className.split(/\s+/).some((name) => {
    const utility = name.replace(variants, "").replace(/^!|!$/g, "");
    const property = /^\[(overflow(?:-[a-z]+)?:[^\]]*)\]$/.exec(utility)?.[1];
    if (property !== undefined) return styleClips(property.replace(/_/g, " "));
    return /^overflow(?:-[xy])?-clip$/.test(utility);
  });
}

/** True when an inline style clips overflow. Comments are removed first. */
export function styleClips(style: string): boolean {
  return plainCss(style).split(";").some((declaration) => {
    const value = overflowValue(declaration);
    return value !== undefined && valueClips(value);
  });
}
