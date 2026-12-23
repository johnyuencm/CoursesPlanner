// What a person reads on a rendered page. The planner (#126) and Paths (#138) tests share it.
import { readFileSync } from "node:fs";
import path from "node:path";
import { load } from "cheerio";

/** MSCS Boston: a roadmap with no modeled degree rules, so Map tier. */
export const MAP_KEY = "northeastern/computer-science-mscs-976b977119";

/**
 * Markup as plain text: the text nodes, then the attributes that a browser shows or a screen reader reads,
 * then `more` (such as the page description). Class names are not text.
 */
export function pageText(html: string, ...more: (string | null | undefined)[]): string {
  const attributes = [...html.matchAll(/\s(?:aria-(?:label|description|valuetext)|title|alt|placeholder)="([^"]*)"/g)].map((match) => match[1]);
  return `${html.replace(/<[^>]+>/g, " ")} ${attributes.join(" ")} ${more.join(" ")}`.replace(/\s+/g, " ");
}

/**
 * Server HTML as a browser with no JS shows it (#249). The noscript content shows, and each `@media (scripting: none)` rule of globals.css hides its elements.
 * shortcut: it reads only rules of the form `@media (scripting: none) { <selectors> { display: none; } }`; extend it if globals.css hides elements in another way.
 */
export function withoutJs(html: string) {
  const $ = load(html, { scriptingEnabled: false });
  const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
  for (const [, selectors] of css.matchAll(/@media \(scripting: none\) \{ ([^{}]+) \{ display: none; \} \}/g)) $(selectors).remove();
  return $;
}

/** Server HTML as a browser with JS shows it before the scripts run: the browser does not show noscript content. */
export function withJs(html: string) {
  const $ = load(html);
  $("noscript").remove();
  return $;
}
