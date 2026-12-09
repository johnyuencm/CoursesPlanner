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

/**
 * Each selector of a rule that clips overflow. Comments are removed first. A brace stack gives each declaration the
 * selector of its own rule, also before or after a nested rule ("& .x { }"). A selector list splits only on top-level
 * commas, so ":is(main, .x)" stays one selector. Strings that hold braces or semicolons are out of scope.
 */
export function clippedSelectors(css: string): string[] {
  const clipped: string[] = [];
  const open: string[] = [];
  const parts = css.replace(/\/\*[^]*?\*\//g, "").split(/([{};])/);
  for (let index = 0; index < parts.length; index += 2) {
    const [text, brace] = [parts[index], parts[index + 1]];
    if (brace === "{") { open.push(text.trim()); continue; }
    const value = overflowValue(text);
    if (value !== undefined && open.length && valueClips(value)) {
      clipped.push(...open.at(-1)!.split(/,(?![^()]*\))/).map((selector) => selector.trim()));
    }
    if (brace === "}") open.pop();
  }
  return clipped;
}

/** True when a class list has a Tailwind overflow clip class ("overflow-x-clip", also with a variant such as "max-md:"). */
export function classClips(className: string): boolean {
  return /(?:^|\s)(?:[\w-]+:)*overflow(?:-[xy])?-clip(?=\s|$)/.test(className);
}

/** True when an inline style clips overflow. */
export function styleClips(style: string): boolean {
  return style.split(";").some((declaration) => {
    const value = overflowValue(declaration);
    return value !== undefined && valueClips(value);
  });
}
