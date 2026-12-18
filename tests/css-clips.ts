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

// Braces and semicolons inside a string are masked, so neither opens, closes or ends a rule. unmask() gives them back.
const MASK: Record<string, string> = { "{": "\uE000", "}": "\uE001", ";": "\uE002" };
const unmask = (text: string) => text.replace(/[\uE000-\uE002]/g, (char) => "{};"[char.charCodeAt(0) - 0xe000]);

/** CSS with its comments removed and the braces and semicolons in its strings masked, in one pass. */
export function plainCss(css: string): string {
  let [out, quote] = ["", ""];
  for (let index = 0; index < css.length; index++) {
    const char = css[index];
    if (quote) {
      if (char === "\\") { const next = css[++index] ?? ""; out += char + (MASK[next] ?? next); continue; }
      if (char === quote) quote = "";
      out += MASK[char] ?? char;
    } else if (char === "/" && css[index + 1] === "*") {
      const close = css.indexOf("*/", index + 2);
      index = close < 0 ? css.length : close + 1;
    } else {
      if (char === '"' || char === "'") quote = char;
      out += char;
    }
  }
  return out;
}

/** A list split on one separator at the top level only: not inside parentheses, brackets or strings. */
function topLevelSplit(list: string, separator: string): string[] {
  const parts: string[] = [];
  let [depth, quote, start] = [0, "", 0];
  for (let index = 0; index < list.length; index++) {
    const char = list[index];
    if (quote) { if (char === "\\") index++; else if (char === quote) quote = ""; }
    else if (char === '"' || char === "'") quote = char;
    else if (char === "(" || char === "[") depth++;
    else if (char === ")" || char === "]") depth--;
    else if (char === separator && depth === 0) { parts.push(list.slice(start, index)); start = index + 1; }
  }
  return [...parts, list.slice(start)];
}

/** A selector list split on its top-level commas only, so ":is(main, .x)" stays one selector. */
const selectorList = (list: string) => topLevelSplit(list, ",").map((selector) => selector.trim()).filter(Boolean);

/**
 * A nested selector against one parent. Each "&" (and ":scope" in @scope) outside a string takes the
 * parent: as is at the start of a compound, as ":is(parent)" after another simple selector (".open&"). A selector
 * with no "&" is a descendant of the parent.
 */
function resolveNesting(selector: string, parent: string): string {
  let [out, quote, nested] = ["", "", false];
  for (let index = 0; index < selector.length; index++) {
    const char = selector[index];
    if (quote) { if (char === "\\") { out += char + (selector[++index] ?? ""); continue; } if (char === quote) quote = ""; }
    else if (char === '"' || char === "'") quote = char;
    else if (char === "&" || selector.startsWith(":scope", index)) {
      const compoundStart = out === "" || /[\s>+~(,]$/.test(out);
      out += compoundStart && /^[^\s>+~]+$/.test(parent) ? parent : `:is(${parent})`;
      if (char !== "&") index += ":scope".length - 1;
      nested = true;
      continue;
    }
    out += char;
  }
  return nested ? out : `${parent} ${selector}`;
}

/** A nested selector list against each parent selector; the list as is at the top level. */
function nestedSelectors(prelude: string, parents: string[] | null): string[] {
  const own = selectorList(prelude);
  return parents === null ? own : parents.flatMap((parent) => own.map((selector) => resolveNesting(selector, parent)));
}

// A conditional group rule keeps the selector of its parent rule ("@variant" is the Tailwind form). A keyframe holds no
// box selector. The finder throws on any other at-rule that holds a clip, so a new form fails loudly.
const GROUP_RULE = /^@(?:media|supports|container|layer|starting-style|variant)\b/i;
const NO_BOX_RULE = /^@(?:-webkit-)?keyframes\b/i;

/** The open block of an at-rule: its selectors, the parent's for a group rule, "skip", or the prelude if unknown. */
function atRuleBlock(prelude: string, current: string[] | null): string[] | null | "skip" | { unknown: string } {
  if (GROUP_RULE.test(prelude)) return current;
  if (NO_BOX_RULE.test(prelude)) return "skip";
  const utility = /^@utility\s+([\w-]+?)(-\*)?$/i.exec(prelude);
  // A Tailwind utility: any element whose class names it, also with a variant ("md:clip-x") or a value ("clip-4").
  if (utility) return [`[class*="${utility[1]}${utility[2] ? "-" : ""}"]`];
  const scope = /^@scope\s*(?:\((.*?)\))?(?:\s*to\s*\(.*\))?$/is.exec(prelude);
  // "@scope (root)" resolves its rules against the root; the "to" limit is left out, so the finder may find more.
  if (scope) return scope[1] === undefined ? current : nestedSelectors(scope[1], current);
  return { unknown: prelude };
}

/**
 * Each selector of a rule that clips overflow. A brace stack gives each declaration the resolved selector of its own
 * rule, also in a nested rule ("& main { }", "main { }"), in a nested @media or @variant, in "@scope (root)" and in a
 * Tailwind "@utility". "@apply" with a clip class counts as a clip.
 */
export function clippedSelectors(css: string): string[] {
  const clipped: string[] = [];
  const open: (string[] | null | "skip" | { unknown: string })[] = [];
  const parts = plainCss(css).split(/([{};])/);
  for (let index = 0; index < parts.length; index += 2) {
    const [text, brace] = [parts[index], parts[index + 1]];
    const current = open.at(-1) ?? null;
    if (brace === "{") {
      const prelude = unmask(text.trim());
      if (current === "skip" || (current !== null && !Array.isArray(current))) open.push(current);
      else if (prelude.startsWith("@")) open.push(atRuleBlock(prelude, current));
      else open.push(nestedSelectors(prelude, current));
      continue;
    }
    const value = overflowValue(text);
    const apply = /^\s*@apply\s+(.*)$/is.exec(text)?.[1];
    const clips = value !== undefined ? valueClips(value) : apply !== undefined && classClips(apply.trim());
    if (clips && current !== null && typeof current === "object" && !Array.isArray(current)) {
      throw new Error(`The clip finder cannot read this at-rule, and it holds an overflow clip: ${current.unknown}`);
    }
    if (clips && Array.isArray(current)) clipped.push(...current);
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
  return className.split(/\s+/).some((name) => {
    // The utility is the last top-level part: a colon inside brackets ("[&[data-x]]:", "[overflow:clip]") does not split.
    const utility = topLevelSplit(name, ":").at(-1)!.replace(/^!|!$/g, "");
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
