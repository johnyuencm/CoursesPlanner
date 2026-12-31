// The planner text of an Audit-tier and a Map-tier program (#126), and while the catalog loads or fails (#140).
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load } from "cheerio";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

import ProgramLayout from "../app/[universityId]/[programId]/layout";
import PlannerPage, { generateMetadata } from "../app/[universityId]/[programId]/planner/page";
import { AppContext, chainAddedNotice, courseAddedNotice, useAppContextValue } from "../components/app-provider";
import { CourseDetail, CoursePicker } from "../components/course-dialogs";
import { PlanBackup } from "../components/plan-backup";
import PlannerBoard from "../components/planner-board";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { readProgramCatalog } from "../lib/program-catalog";
import { programParams } from "../lib/program-page";
import { validatePlan } from "../lib/requirements-v2";
import type { Catalog, Course, StudentPlan } from "../lib/types";
import { classClips, clippedSelectors, styleClips } from "./css-clips";
import { MAP_KEY, pageText, withJs, withoutJs } from "./page-text";

/**
 * One issue of every kind, so the issue rail shows its messages: CS 2100 misses its prerequisite
 * and its corequisite and is planned twice, ZZ 9999 is not in the catalog, CS 5001 has credits but is not completed.
 */
const PLAN_WITH_ISSUES: StudentPlan = {
  version: 1,
  completedCourses: [],
  waivedCourses: [],
  completedCredits: { "CS 5001": 4 },
  semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "CS 2100" }, { code: "CS 2100" }, { code: "ZZ 9999" }] }],
};

/**
 * The planner page of `key` after its catalog has loaded, as plain text, and the page description.
 * The page shows once with an empty plan and once with PLAN_WITH_ISSUES.
 * Each render shows the corequisite of a course on three surfaces: the Add course dialog on CS 5004
 * (prerequisites not met, the corequisite in its own callout), the course detail dialog on CS 2000,
 * and the target path card on CS 2500 (prerequisites not verified). The placeholder CS 2500 repeats its
 * prerequisite text as its corequisite, so its path card gives the cause one time, with no note (#330).
 */
async function plannerText(key: string): Promise<string> {
  const [universityId = "", programId = ""] = key.split("/");
  const params = () => Promise.resolve({ universityId, programId });
  const catalog = await readProgramCatalog(key);
  const page = await PlannerPage({ params: params() });
  function LoadedPlanner({ issues }: { issues: boolean }) {
    const app = useAppContextValue(key);
    const plan = issues ? PLAN_WITH_ISSUES : app.plan;
    const value = { ...app, catalog, plan, progress: validatePlan(plan, catalog), picker: { courseCode: "CS 5004" }, courseTargetCode: "CS 2500" };
    return createElement(AppContext.Provider, { value }, page, createElement(CoursePicker), createElement(CourseDetail, { code: "CS 2000" }));
  }
  // The board calls useRouter(), which needs a mounted app router. Nothing here navigates.
  const render = (issues: boolean) => renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(LoadedPlanner, { issues })));
  const html = render(false) + render(true);
  const { description } = await generateMetadata({ params: params() });
  return pageText(html, description);
}

test("the Audit-tier planner (MSCS Seattle) keeps its degree audit text (#126)", async () => {
  const text = await plannerText(DEFAULT_CATALOG_KEY);
  assert.match(text, /Requirement groups met/, "the status card shows the degree audit");
  for (const kept of [
    "Arrange semesters, test prerequisites, and see every degree requirement update as you go.",
    "Review audit",
    "What this audit cannot verify",
    "It also counts your credits against the degree rules below.",
    // "issues", not "warnings": the line fits an unmet and an unverified rule (#330 UA332-2).
    "You can still add this course and resolve the audit issues.",
    // Before #214: "The planner checks prerequisites and degree rules.", a shorter list than the plan checks, which run on every tier.
    // The whole description is 160 characters, so a search result or link preview does not cut it.
    "The planner saves the plan only in your browser. It runs plan checks and a degree audit.",
  ]) assert.ok(text.includes(kept), `"${kept}" is missing`);
});

test("the Map-tier planner shows plan checks and never says it gives a degree audit (#126)", async () => {
  const text = await plannerText(MAP_KEY);
  assert.match(text, /Requirements \(map tier\) No degree audit/, "the status card shows Map tier");
  // "audit" stays only where the text says that there is none, or names the official university audit.
  assert.doesNotMatch(text.replace(/no degree audit|official university audit/gi, ""), /audit/i);
  assert.doesNotMatch(text, /degree requirement update|credits against the degree rules|checks prerequisites and degree rules/);
  for (const shown of [
    "Review plan checks",
    "What the plan checks cannot verify",
    "You can still add this course and resolve the plan check issues.",
    // One corequisite text per surface, so the "audit" check above sees them (#126 review H1).
    // The Add course dialog gives the corequisite in its own callout, not under the prerequisite line (#330 TP332-1).
    "CS 5004 must be taken with CS 5005.",
    "Corequisite checked separately: CS 2001.",
    "Prerequisite could not be verified: Course details for CS 2500 are unavailable in the cached department sources.",
    // The issue rail shows one issue of every kind, so the "audit" check above also reads the issue text.
    // The plan has unmet and unverified issues, so the rail heading names both (#330 UA330-2).
    "Plan checks to resolve or review.",
    "CS 2100: prerequisite",
    "CS 2100: corequisite",
    "CS 2100: duplicate course",
    "ZZ 9999: course not in the catalog",
    "CS 5001: credit value",
  ]) assert.ok(text.includes(shown), `"${shown}" is missing`);
});

test("each text that lists the plan checks lists all of them, on both tiers (#141)", async () => {
  // Each kind of plan issue, in the order of the rail labels: prerequisite, corequisite, duplicate, unknown, credits.
  const checks = "prerequisites, corequisites, duplicate courses, courses not in the catalog, and credit values";
  const [audit, map] = await Promise.all([plannerText(DEFAULT_CATALOG_KEY), plannerText(MAP_KEY)]);
  for (const [tier, text] of [["Audit", audit], ["Map", map]] as const) {
    const rail = `No plan check issues found. Checked: ${checks}. Offerings are still unverified.`;
    assert.ok(text.includes(rail), `${tier} tier: the issue rail of an empty plan names every check`);
    // Before #141, the Map tier said "Plan checks prerequisites and term order only". Term order is part of the prerequisite and corequisite checks.
    assert.doesNotMatch(text, /term order/i, `${tier} tier: no text names term order as a separate check`);
    // Before the #141 fix round, the Plan validity card said "Keep resolving catalog-based checks." No plan check has that name.
    assert.doesNotMatch(text, /catalog-based checks/i, `${tier} tier: no text names "catalog-based checks"`);
    // Before review 2026-12-14 0131 (N1), "How the planner works" named only prerequisites and corequisites.
    assert.ok(text.includes(`Add courses to semesters. The planner checks ${checks}.`), `${tier} tier: "How the planner works" names every check`);
  }
  for (const shown of [
    `Requirements (map tier) No degree audit The model does not cover every catalog rule. Plan checks: ${checks}.`,
    `The planner saves the plan only in your browser. The planner checks ${checks}.`,
  ]) assert.ok(map.includes(shown), `Map tier: "${shown}" is missing`);
});

test("the Map heading is short, and on the board only the status card and the rail list the plan checks (#214 N-c)", async () => {
  // Before #214 the Map heading also listed every check: 142 characters, 4 lines at 390 px, and the same list 3 times on one screen.
  const checks = "prerequisites, corequisites, duplicate courses, courses not in the catalog, and credit values";
  const board = await loadedBoard(MAP_KEY, firstTermPlan([]));
  assert.equal(board.match(/<p class="page-description">(.*?)<\/p>/)?.[1], "Arrange semesters. Plan checks run as you go.");
  const text = plainText(board);
  assert.equal(text.split(checks).length - 1, 2, "the board lists the plan checks 2 times, not 3");
  assert.ok(text.includes(`Plan checks: ${checks}.`), "the status card names every check");
  assert.ok(text.includes(`Checked: ${checks}.`), "the rail of an empty plan names every check");
});

test("every planner description keeps the browser-only sentence in its first 160 characters (#141)", async () => {
  // Search results and link previews cut a description at about 160 characters.
  const descriptions = await Promise.all(programParams().map(async (params) => String((await generateMetadata({ params: Promise.resolve(params) })).description)));
  assert.ok(descriptions.length >= 5, `only ${descriptions.length} programs`);
  const cut = descriptions.filter((description) => !description.slice(0, 160).includes("only in your browser."));
  assert.deepEqual(cut, [], "the cut at 160 characters drops the browser-only sentence");
});

test("every Audit-tier planner description keeps its degree audit in its first 160 characters (#330 TP335-2)", async () => {
  // The Audit text names the degree audit last. A longer program name pushes it past the cut of a search result.
  const descriptions = await Promise.all(programParams().map(async (params) => String((await generateMetadata({ params: Promise.resolve(params) })).description)));
  const audit = descriptions.filter((description) => description.includes("a degree audit."));
  assert.ok(audit.length >= 1, "no Audit-tier program has a planner description");
  assert.deepEqual(audit.filter((description) => !description.slice(0, 160).includes("a degree audit.")), [], "the cut at 160 characters drops the degree audit");
});

test("the prerequisite chain toast points to the live audit only on an Audit-tier program (#126)", async () => {
  const [audit, map] = await Promise.all([readProgramCatalog(DEFAULT_CATALOG_KEY), readProgramCatalog(MAP_KEY)]);
  assert.equal(
    chainAddedNotice(audit, ["CS 5001", "CS 5002"], "CS 5004", []),
    "CS 5001, CS 5002 added along the path to CS 5004. Check the live audit for prerequisites and corequisites.",
  );
  assert.equal(
    chainAddedNotice(map, ["CS 5001", "CS 5002"], "CS 5004", ["Fall 2026"]),
    "CS 5001, CS 5002 added along the path to CS 5004. Created Fall 2026. Review the plan checks for prerequisites and corequisites.",
  );
});

test("the prerequisite chain toast of a path with only the target names the add, not a path (#330 UA326-2)", async () => {
  const map = await readProgramCatalog(CYBER_KEY);
  // A review card adds only CY 5200. Before: "CY 5200 added along the path to CY 5200."
  assert.equal(
    chainAddedNotice(map, ["CY 5200"], "CY 5200", []),
    "CY 5200 added to your plan. Review the plan checks for prerequisites and corequisites.",
  );
  assert.equal(
    chainAddedNotice(map, ["CY 5200"], "CY 5200", ["Fall 2026"]),
    "CY 5200 added to your plan. Created Fall 2026. Review the plan checks for prerequisites and corequisites.",
  );
});

/** The planner board without a catalog, as HTML. `state` changes the catalog load state of the provider's first state. */
function boardWithoutCatalog(state: Partial<ReturnType<typeof useAppContextValue>> = {}): string {
  function Board() {
    return createElement(AppContext.Provider, { value: { ...useAppContextValue(DEFAULT_CATALOG_KEY), ...state } }, createElement(PlannerBoard));
  }
  return renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(Board)));
}

/** The words that say the catalog failed (#140). Before #145, the heading and the backup panel also said "unavailable". */
const CATALOG_FAILED = /did not load|unavailable/gi;

test("while the catalog loads, the planner HTML has the loading text, which shows after the delay, and a silent status, not the unavailable text (#140, #212, #226)", () => {
  // The provider's first state is the server render. `hydrated` is the state after the plan loads from browser storage.
  for (const html of [boardWithoutCatalog(), boardWithoutCatalog({ hydrated: true })]) {
    // The text is in the server HTML, so with slow or no JS the box is not empty. It shows when the fade-in starts (#226).
    // The status clock has the same delay (tests/planner-loaded-status.test.ts). A load that ends first removes the box: it shows and says nothing (#212).
    assert.ok(html.includes('<div class="empty-state loading-state" style="animation-delay:300ms">'), "the loading box fades in after 300 ms");
    // A screen reader can read the visible text, also with no JS. Later the status says the detail, and the visible detail is hidden (#238).
    assert.ok(html.includes("<h2>Loading the course map</h2><p>Reading the official catalog and the plan saved in this browser.</p>"), "the loading text is in the server HTML");
    assert.ok(html.includes('<p class="sr-only" role="status"></p></div>'), "the loading status region is in the box, empty, before its text comes (#140)");
    // A status region with content speaks. An empty one stays silent until its text changes.
    assert.equal(html.match(/role="status"[^>]*>(?!<\/)/g), null, "no status region speaks before the delay ends");
    assert.equal(html.match(CATALOG_FAILED), null, "no failure text shows while the catalog loads");
  }
  // One source for the delay: the box gets it from the status clock (#226). A delay in the stylesheet could differ from it.
  const rules = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8").match(/\.loading-state[^{}]*\{[^}]*\}/g) ?? [];
  assert.ok(rules.some((rule) => rule.includes("animation: fade-in var(--dur) linear both;")), "the box stays hidden until its fade-in starts");
  assert.ok(rules.every((rule) => !/\d+m?s\b/.test(rule)), "no stylesheet rule gives the loading box a delay of its own");
});

test("with no JavaScript, the loading box says that the course map needs JavaScript, and links to the course index (#238)", () => {
  // With no JS the catalog never loads, so "Loading the course map" stays for ever. A noscript line tells why and gives a way out (#238 U2).
  // The same box shows on Explore, so the line names the course map, as the loading heading does, not one page.
  // The line of the box is a paragraph. The other noscript texts of the board are spans in a line of their own (ScriptText, #249).
  const [line] = boardWithoutCatalog().match(/<noscript><p>(?:(?!<\/noscript>)[^])*<\/noscript>/) ?? [];
  assert.ok(line, "the loading box has a noscript line");
  assert.match(line, /The course map needs JavaScript\./, "the line says what is wrong");
  // The course index is plain HTML on the server, so it works with no JS (app/[universityId]/[programId]/courses/page.tsx).
  assert.match(line, /<a [^>]*href="\/northeastern\/computer-science-mscs-sea-8b0d00dbda\/courses"[^>]*>course index<\/a>/, "the line links to the course index of this program");
});

test("with no JavaScript, the planner says only what is true: no loading text, and the heading and the backup panel say what needs JavaScript (#249)", () => {
  // The server render. With no JS it stays: the plan never loads from browser storage, and the catalog never loads.
  const html = boardWithoutCatalog();
  const $ = withoutJs(html);
  const text = $.root().text();
  for (const loading of ["Loading the course map", "Reading the official catalog", "while the catalog loads", "Wait for the catalog to finish loading"]) {
    assert.ok(!text.includes(loading), `with no JS, "${loading}" does not show (#238 F1)`);
  }
  assert.equal($(".spin").length, 0, "with no JS, no spinner turns");
  assert.ok(text.includes("The course map needs JavaScript."), "the loading box says why the map does not show (#238)");
  assert.ok(text.includes("Your local plan stays in this browser. Turn on JavaScript to see it or download a backup."), "the heading says what needs JavaScript");
  const id = html.match(/<button[^>]*aria-describedby="([^"]+)"[^>]*>(?:(?!<\/button>)[^])*Restore backup/)?.[1];
  assert.equal($(`[id="${id}"]`).text(), "Turn on JavaScript to download or restore a backup.", "the visible reason that describes the off Restore backup is true with no JS (#149)");
  // With JS, the browser does not show noscript content. The same HTML says that the catalog loads, as before.
  const js = withJs(html);
  assert.ok(js.root().text().includes("Your local plan remains available for backup while the catalog loads."), "with JS, the heading says that the catalog loads");
  assert.equal(js(`[id="${id}"]`).text(), "Wait for the catalog to finish loading before restoring.", "with JS, the reason says that the catalog loads");
  assert.ok(!js.root().text().includes("Turn on JavaScript"), "with JS, no text asks to turn on JavaScript");
});

test("after the request fails, the planner says so once, and only the failure card speaks, as an alert (#140, #145)", () => {
  const html = boardWithoutCatalog({ hydrated: true, catalogBusy: false, catalogError: "Failed to fetch" });
  assert.deepEqual(html.match(CATALOG_FAILED), ["did not load"], "the page says the catalog failed once, in the failure card");
  assert.deepEqual([...html.matchAll(/role="(status|alert)"[^>]*>(?!<\/)/g)].map((match) => match[1]), ["alert"], "only one live region speaks, and it is an alert");
  assert.match(html, /role="alert"[^>]*>(?:(?!<\/h3>)[^])*<h3>The course catalog did not load<\/h3>/, "the alert holds the failure card");
  assert.ok(html.includes("Try again"), "the failure offers a retry");
  assert.ok(!html.includes("loading-state"), "no loading state shows after the request fails");
  assert.ok(!html.includes("board-placeholder"), "the failure state reserves no blank screen for the board");
});

test("the failure card says what failed and what to do in one plain sentence, not the raw error (#145)", () => {
  // A 503 with an HTML body gives this raw error (docs/reviews/2026-11-19-140-user_advocate.md, M1).
  const html = boardWithoutCatalog({ hydrated: true, catalogBusy: false, catalogError: `Unexpected token '<', "<html>Serv"... is not valid JSON` });
  // The sentence is true for a lost connection and for a server error such as this 503 (docs/reviews/2026-11-20-145-project_manager.md, M1).
  assert.match(html, /<h3>The course catalog did not load<\/h3><p>Check your connection, or try later\.<\/p>/, "the card has its title and one sentence");
  assert.ok(!html.includes("Unexpected token"), "the raw error stays out of the page");
});

test("after a failure, Try again comes before the backup panel, so a phone shows it without scrolling (#145)", () => {
  // The backup panel grows after a failure (plan summary, checkbox), so at 390 px it pushed Try again below the fold.
  const html = boardWithoutCatalog({ hydrated: true, catalogBusy: false, catalogError: "Failed to fetch" });
  const retry = html.indexOf("Try again");
  assert.ok(retry > 0 && retry < html.indexOf('aria-label="Plan backup"'), "Try again comes before the backup panel");
});

test("the reason Restore backup is off is visible text that describes the button, not only a tooltip (#145)", () => {
  // Touch and keyboard users cannot open the title tooltip of a disabled button.
  for (const [state, reason] of [
    [{ hydrated: true }, "Wait for the catalog to finish loading before restoring."],
    [{ hydrated: true, catalogBusy: false, catalogError: "Failed to fetch" }, "Review the current plan and confirm before restoring."],
  ] as const) {
    const html = boardWithoutCatalog(state);
    const id = html.match(/<button[^>]*aria-describedby="([^"]+)"[^>]*>(?:(?!<\/button>)[^])*Restore backup/)?.[1];
    assert.ok(id && withJs(html)(`p.muted[id="${id}"]`).text() === reason, `"${reason}" is visible text that describes Restore backup`);
  }
});

test("a disabled Restore backup always shows its reason, in every load state of the plan and the catalog (#149)", async () => {
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const catalogLoads = "Wait for the catalog to finish loading before restoring.";
  const planLoads = "Wait for your saved plan to finish loading before restoring.";
  const review = "Review the current plan and confirm before restoring.";
  // `hydrated` is false until the plan loads from browser storage. null: Restore backup is on, so it needs no reason.
  const states: [state: Partial<ReturnType<typeof useAppContextValue>>, reason: string | null][] = [
    [{ hydrated: false, catalog: null, catalogBusy: true }, catalogLoads], // the server render
    [{ hydrated: false, catalog: null, catalogBusy: false }, planLoads],
    [{ hydrated: false, catalog, catalogBusy: true }, planLoads],
    [{ hydrated: false, catalog, catalogBusy: false }, planLoads],
    [{ hydrated: true, catalog: null, catalogBusy: true }, catalogLoads],
    [{ hydrated: true, catalog: null, catalogBusy: false }, review],
    [{ hydrated: true, catalog, catalogBusy: true }, null], // a refresh
    [{ hydrated: true, catalog, catalogBusy: false }, null],
  ];
  for (const [state, reason] of states) {
    function Panel() {
      return createElement(AppContext.Provider, { value: { ...useAppContextValue(DEFAULT_CATALOG_KEY), ...state } }, createElement(PlanBackup));
    }
    const html = renderToStaticMarkup(createElement(Panel));
    const name = `plan ${state.hydrated ? "loaded" : "loading"}, catalog ${state.catalog ? "loaded" : state.catalogBusy ? "loading" : "failed"}${state.catalog && state.catalogBusy ? " and refreshing" : ""}`;
    const button = html.match(/<button(?:(?!<\/button>)[^])*Restore backup/)?.[0] ?? "";
    assert.equal(/\sdisabled=""/.test(button), reason !== null, `${name}: Restore backup is ${reason ? "off" : "on"}`);
    const id = button.match(/aria-describedby="([^"]+)"/)?.[1];
    if (reason) assert.ok(id && withJs(html)(`p.muted[id="${id}"]`).text() === reason, `${name}: "${reason}" is visible text that describes Restore backup`);
    else assert.equal(id, undefined, `${name}: no reason describes Restore backup`);
  }
});

test("while the catalog loads, a placeholder one screen tall holds the place of the board (#144)", () => {
  // The loaded board is taller than one screen at 1280 and 390 px. So the page text below the board
  // starts below the fold and stays there when the board lands (docs/reviews/2026-11-20-issue144-verification.md).
  for (const html of [boardWithoutCatalog(), boardWithoutCatalog({ hydrated: true })]) {
    assert.ok(html.includes('<div class="board-placeholder"><div class="empty-state loading-state"'), "the loading state is in the board placeholder");
  }
  assert.match(readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8"), /\.board-placeholder \{ min-height: 100vh; \}/, "the placeholder is one screen tall");
});

/** Cybersecurity MS (Map tier). */
const CYBER_KEY = "northeastern/cybersecurity-ms-429a5fa183";

/** A plan with `codes` in its first term, so no earlier term can hold a Suggested fix. */
function firstTermPlan(codes: string[]): StudentPlan {
  return {
    version: 1,
    completedCourses: [],
    waivedCourses: [],
    completedCredits: {},
    semesters: [
      { id: "fall", name: "Fall 2026", type: "academic", courses: codes.map((code) => ({ code })) },
      { id: "spring", name: "Spring 2027", type: "academic", courses: [] },
    ],
  };
}

/** The planner board of `key` with `plan`, after the catalog has loaded, as HTML. `edit` can change the loaded catalog. */
async function loadedBoard(key: string, plan: StudentPlan, edit?: (catalog: Catalog) => void): Promise<string> {
  // readProgramCatalog shares one object per key, so an edit works on a copy.
  const loaded = await readProgramCatalog(key);
  const catalog = edit ? structuredClone(loaded) : loaded;
  edit?.(catalog);
  function Board() {
    const value = { ...useAppContextValue(key), catalog, plan, progress: validatePlan(plan, catalog) };
    return createElement(AppContext.Provider, { value }, createElement(PlannerBoard));
  }
  return renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(Board)));
}

const plainText = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** The Plan validity card of a planner board, as plain text, without its kicker. */
const validityCard = (html: string) => plainText(html.match(/<span class="status-kicker">Plan validity<\/span>(.*?)<\/article>/)?.[1] ?? "");

test("the Plan validity card text matches the plan state, on both tiers (#141)", async () => {
  // All Seattle degree rules, completed: 3 core courses, 3 breadth courses from 2 areas, and 12 elective credits.
  const complete: StudentPlan = {
    version: 1,
    completedCourses: ["CS 5010", "CS 5011", "CS 5800", "CS 5100", "CS 5400", "CS 5200", "CS 6120", "CS 5500", "CS 6140"],
    waivedCourses: [],
    completedCredits: {},
    semesters: [],
  };
  const card = async (key: string, plan: StudentPlan) => validityCard(await loadedBoard(key, plan));
  assert.deepEqual(
    {
      auditSatisfied: await card(DEFAULT_CATALOG_KEY, complete),
      auditOpen: await card(DEFAULT_CATALOG_KEY, firstTermPlan([])),
      auditIssues: await card(DEFAULT_CATALOG_KEY, PLAN_WITH_ISSUES),
      // A Map-tier plan is never satisfied. So with 0 issues, the card must not ask for more work.
      mapOpen: await card(MAP_KEY, firstTermPlan([])),
      mapIssues: await card(MAP_KEY, PLAN_WITH_ISSUES),
    },
    {
      auditSatisfied: "No blocking issues Modeled requirements are satisfied.",
      // "Met", as on the Requirement groups met card and in GLOSSARY.md. "Open" can mean open for enrollment (#214 N-a).
      auditOpen: "No blocking issues No plan check issues found. Some degree requirements are not met yet.",
      auditIssues: "5 issues Resolve the plan check issues.",
      mapOpen: "No blocking issues No plan check issues found.",
      mapIssues: "5 issues Resolve the plan check issues.",
    },
  );
});

test("each issue rail label names its plan check in the singular, never the kind id, on both tiers (#214 N-b)", async () => {
  // Before #214 the rail showed the kind id, for example "ZZ 9999: unknown", but the plan check list says "courses not in the catalog".
  for (const key of [DEFAULT_CATALOG_KEY, MAP_KEY]) {
    const html = await loadedBoard(key, PLAN_WITH_ISSUES);
    const labels = [...html.matchAll(/<div class="audit-issue [^"]*">.*?<strong>(.*?)<\/strong>/g)].map((match) => match[1]);
    assert.deepEqual(labels, [
      "CS 5001: credit value",
      "CS 2100: prerequisite",
      "CS 2100: corequisite",
      "CS 2100: duplicate course",
      "ZZ 9999: course not in the catalog",
    ], `${key}: one label for each kind of plan issue`);
  }
});

test("the issue rail heading also gives the issue count to a screen reader (#330 UA337-3)", async () => {
  // The count shows on the line above the heading. The press puts focus on the heading, so a screen reader heard no count.
  const heading = (html: string) => html.match(/<h2 id="plan-issue-heading"[^>]*>(.*?)<\/h2>/)?.[1] ?? "";
  assert.deepEqual(
    {
      many: heading(await loadedBoard(MAP_KEY, PLAN_WITH_ISSUES)),
      one: heading(await loadedBoard(CYBER_KEY, firstTermPlan(["CY 5200"]))),
      none: heading(await loadedBoard(MAP_KEY, firstTermPlan([]))),
    },
    {
      // PLAN_WITH_ISSUES has unmet and unverified issues (#330 UA330-2).
      many: 'Plan checks to resolve or review.<span class="sr-only"> 5 issues.</span>',
      one: 'Plan checks that need attention.<span class="sr-only"> 1 issue.</span>',
      none: "No plan check issues found.",
    },
  );
});

test("a course not in the catalog gets no advisor step in the issue rail, on both tiers (#330 TL326-1)", async () => {
  // A code not in the catalog is a warning, as an unverified rule is. Only an unverified rule gets "Suggested: confirm it with your advisor".
  for (const key of [DEFAULT_CATALOG_KEY, MAP_KEY]) {
    const html = await loadedBoard(key, PLAN_WITH_ISSUES);
    const item = html.match(/<div class="audit-issue warning">(.*?<strong>ZZ 9999: .*?)<\/div><\/div>/)?.[1] ?? "";
    assert.equal(plainText(item), "ZZ 9999: course not in the catalog ZZ 9999 is not in the current catalog and earns no degree credit. View ZZ 9999", `${key}: no Suggested line`);
  }
});

/** The icon at the start of `html`: "info" or "triangle-alert" (lucide names). */
const iconName = (html: string) => html.match(/^<svg[^>]*class="[^"]*\blucide-(info|triangle-alert)\b/)?.[1] ?? "";

/** The plan card pill and warning line of `code`, its prerequisite message in the issue rail, and the icons of the card line and the rail item. */
function prerequisiteTexts(html: string, code: string) {
  const card = html.match(new RegExp(`<article[^>]*id="plan-course-${code.replace(" ", "-")}"[^>]*>(.*?)</article>`))?.[1] ?? "";
  const cardLine = card.match(/<div class="plan-course-warning"[^>]*><p>(.*?)<\/p>/)?.[1] ?? "";
  return {
    pill: plainText(card.match(/<span class="status-pill [^"]*">(.*?)<\/span>/)?.[1] ?? ""),
    card: plainText(cardLine),
    rail: plainText(html.match(new RegExp(`<strong>${code}: prerequisite</strong><p>(.*?)</p>`))?.[1] ?? ""),
    icons: `${iconName(cardLine)} / ${iconName(html.match(new RegExp(`<div class="audit-issue [a-z]+">(<svg(?:(?!<div).)*</svg>)<div><strong>${code}: prerequisite</strong>`))?.[1] ?? "")}`,
  };
}

test("the plan card and the issue rail use the same words for an unmet and an unverified prerequisite (#166)", async () => {
  // CY 5200 also accepts "graduate program admission", which no plan shows. So the rule is not verified, but it is not unmet.
  const html = await loadedBoard(CYBER_KEY, firstTermPlan(["CY 5200", "CY 5065"]));
  assert.deepEqual(
    { unverified: prerequisiteTexts(html, "CY 5200"), unmet: prerequisiteTexts(html, "CY 5065") },
    {
      unverified: {
        pill: "Needs review",
        card: "Prerequisite could not be verified: graduate program admission. Suggested: confirm it with your advisor.",
        rail: "Prerequisite could not be verified: (CS 2550 (minimum grade D-) OR CY 2550 (minimum grade D-) OR IA 5010 (minimum grade C-) OR CY 5010 (minimum grade C-) OR unverified requirement: graduate program admission).",
        // The card line and the rail item use the same icon: Info for a review, a warning triangle for an unmet rule (#330 UA326-1).
        icons: "info / info",
      },
      unmet: { pill: "Prereq unmet", card: "Prerequisite not met.", rail: "Prerequisite not met: CY 5010 (minimum grade C-).", icons: "triangle-alert / triangle-alert" },
    },
  );
});

test("a course that the catalog lacks shows unknown credits on the plan card and in the picker, not 0 credits (#173)", async () => {
  const key = "northeastern/data-science-ms-ptl-0da0db71be";
  const catalog = await readProgramCatalog(key);
  const plan = firstTermPlan(["GE 1111", "EECE 2150", "CS 6954", "ZZ 9999"]);
  // DS 7995 has 1 to 4 credits. Its plan card shows the planned credits, not the range of the picker.
  plan.semesters[0]?.courses.push({ code: "DS 7995", credits: 3 });
  const board = await loadedBoard(key, plan);
  /** The credits of `code` on its plan card, in the picker list and in the picker selection. */
  const credits = (code: string) => {
    function Picker() {
      return createElement(AppContext.Provider, { value: { ...useAppContextValue(key), catalog, picker: { courseCode: code } } }, createElement(CoursePicker));
    }
    const picker = renderToStaticMarkup(createElement(Picker));
    return {
      card: plainText(board.match(new RegExp(`id="plan-course-${code.replace(" ", "-")}".*?<span class="plan-course-credits">(.*?)</span>`))?.[1] ?? ""),
      list: plainText(picker.match(new RegExp(`<strong>${code}</strong>.*?</span></span><span>(.*?)</span>`))?.[1] ?? ""),
      selection: plainText(picker.match(/<span class="credit-value">(.*?)<\/span>/)?.[1] ?? ""),
    };
  };
  // The scraper gives the placeholder GE 1111 0 credits, but its real credits are unknown.
  // The plan card names the unit, as the picker does: a bare "Unknown" under "Not in this catalog" can read as an unknown course (#330 UA330-1).
  assert.deepEqual(credits("GE 1111"), { card: "Unknown credits", list: "Unknown cr", selection: "Unknown credits" });
  // ZZ 9999 is not in the catalog at all, so the picker finds nothing.
  assert.deepEqual(credits("ZZ 9999"), { card: "Unknown credits", list: "", selection: "" });
  assert.deepEqual(credits("EECE 2150"), { card: "5 credits", list: "5 cr", selection: "5 credits" });
  // CS 6954 is a real course with 0 credits. Only a placeholder has unknown credits.
  assert.deepEqual(credits("CS 6954"), { card: "0 credits", list: "0 cr", selection: "0 credits" });
  assert.equal(credits("DS 7995").card, "3 credits");
});

test("on a phone the credit text of a plan card does not make the title column narrower (#330 UA330-1)", () => {
  const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
  // The block of phone rules, not the one-line 620 px rule of the overview above it.
  const phone = css.slice(css.indexOf("@media (max-width: 620px) {\n"));
  // Up to 620 px the credit text was in grid column 3, with the status pill. "Unknown credits" is wider than the "Planned" pill,
  // so column 3 got wider: at 390 px the title column lost 36 px and "EECE 2150" broke into two lines.
  // A grid item that spans the flexible title column does not change the width of column 3 (artifacts/reviews/logs-330-fix2/measure-card.log).
  // Since #388 the span is in the base rule, so it holds at all widths. The phone rule only puts the text at the right.
  assert.match(css, /\n\.plan-course-credits \{ grid-column: 2 \/ 4;/);
  assert.match(phone.slice(0, phone.indexOf("\n}\n")), /\.plan-course-credits \{ justify-self: end; \}/);
});

test("a plan card keeps the credit text, the credit select, the code and the Move select inside the card at all widths (#388)", () => {
  const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
  const rule = (selector: string) => css.match(new RegExp(`\\n${selector.replace(/[.>]/g, (c) => `\\${c}`)} \\{([^}]*)\\}`))?.[1] ?? "";
  // Above 620 px "Unknown credits" was 12.6 px (1280) and 28.6 px (621) past grid column 2 (artifacts/reviews/logs-388/live-388-before.txt).
  assert.match(rule(".plan-course-credits"), /grid-column: 2 \/ 4;/);
  // In column 3 the credit select made the pill column wider: the DS 7995 title was 40 px at 621 px.
  assert.match(rule(".plan-course > .credit-select"), /grid-column: 2 \/ 4;/);
  // The pill wraps below the title before the code breaks: the title's smallest width is the code, not the course name.
  assert.match(rule(".plan-course-head"), /grid-column: 2 \/ 4;.*flex-wrap: wrap;/);
  assert.match(rule(".plan-course-title strong"), /white-space: nowrap;/);
  assert.match(rule(".plan-course-title span"), /contain: inline-size;/);
  assert.doesNotMatch(rule(".plan-course-title"), /min-width: 0/);
  // With 44 px touch buttons the select shrinks; before, it started 24 px left of the card content edge.
  assert.match(rule(".compact-select"), /min-width: 0;/);
  assert.match(rule(".compact-select select"), /width: 100%; max-width: 98px;/);
});

test("a term total with a course of unknown credits says so, not only the known sum (#330 TL326-5)", async () => {
  // Fall is the live case: the placeholder GE 1111 ("Unknown") and CS 6954 (0 credits). ZZ 9999 is not in the catalog.
  const plan: StudentPlan = {
    ...firstTermPlan([]),
    semesters: [
      { id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "GE 1111" }, { code: "CS 6954" }] },
      { id: "spring", name: "Spring 2027", type: "academic", courses: [{ code: "ZZ 9999" }, { code: "EECE 2150" }] },
      { id: "summer", name: "Summer 2027", type: "academic", courses: [{ code: "CS 6955" }] },
    ],
  };
  const board = await loadedBoard("northeastern/data-science-ms-ptl-0da0db71be", plan);
  const total = (term: string) => plainText(board.match(new RegExp(`aria-label="${term}".*?<div class="semester-meta">.*?</label><span>(.*?)</span>`))?.[1] ?? "");
  assert.deepEqual(
    { fall: total("Fall 2026"), spring: total("Spring 2027"), summer: total("Summer 2027") },
    { fall: "0 planned credits + unknown", spring: "5 planned credits + unknown", summer: "0 planned credits" },
  );
});

test("an unverified prerequisite names a next step on the plan card and in the issue rail, under a heading for review (#173)", async () => {
  /** The rail heading, the h2 under it without the count for a screen reader, and the Suggested line under the prerequisite message of `code` in the rail. */
  const rail = (html: string, code: string) => ({
    heading: plainText(html.match(/<div class="audit-heading"><span class="section-kicker">(.*?)<\/span>/)?.[1] ?? ""),
    subheading: plainText(html.match(/<h2 id="plan-issue-heading"[^>]*>(.*?)<span class="sr-only">/)?.[1] ?? ""),
    suggested: plainText(html.match(new RegExp(`<strong>${code}: prerequisite</strong><p>.*?</p><p class="muted">(.*?)</p>`))?.[1] ?? ""),
  });
  // CY 5200 also accepts "graduate program admission". No plan can show it, so the student confirms it with an advisor.
  const reviewOnly = await loadedBoard(CYBER_KEY, firstTermPlan(["CY 5200"]));
  // CY 5065 misses CY 5010. That is unmet. With an unmet and an unverified issue, the rail heading fits both (#330 PM326-1).
  const mixed = await loadedBoard(CYBER_KEY, firstTermPlan(["CY 5200", "CY 5065"]));
  // With only unmet issues, the rail keeps its heading for a blocked plan.
  const unmetOnly = await loadedBoard(CYBER_KEY, firstTermPlan(["CY 5065"]));
  // In the second term, adding CY 5010 to the first term verifies CY 5200. That fix is the only next step.
  const withFix = await loadedBoard(CYBER_KEY, { ...firstTermPlan([]), semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [] }, { id: "spring", name: "Spring 2027", type: "academic", courses: [{ code: "CY 5200" }] }] });
  assert.deepEqual(
    {
      reviewOnly: { card: prerequisiteTexts(reviewOnly, "CY 5200").card, ...rail(reviewOnly, "CY 5200") },
      mixed: { review: prerequisiteTexts(mixed, "CY 5200").card, unmet: prerequisiteTexts(mixed, "CY 5065").card, ...rail(mixed, "CY 5065") },
      unmetOnly: rail(unmetOnly, "CY 5065"),
      withFix: { card: prerequisiteTexts(withFix, "CY 5200").card, suggested: rail(withFix, "CY 5200").suggested },
    },
    {
      reviewOnly: {
        // The card names the short cause, so the student sees it without the long rule of the rail (#330 PM326-2).
        card: "Prerequisite could not be verified: graduate program admission. Suggested: confirm it with your advisor.",
        heading: "What needs review?",
        subheading: "Plan checks that need attention.",
        suggested: "Suggested: confirm it with your advisor.",
      },
      mixed: {
        review: "Prerequisite could not be verified: graduate program admission. Suggested: confirm it with your advisor.",
        unmet: "Prerequisite not met.",
        heading: "What needs attention?",
        // The h2 names the two kinds of issue, so the rail does not say "attention" two times (#330 UA330-2).
        subheading: "Plan checks to resolve or review.",
        suggested: "",
      },
      unmetOnly: { heading: "Why is this blocked?", subheading: "Plan checks that need attention.", suggested: "" },
      withFix: { card: "Prerequisite could not be verified: graduate program admission. Suggested: add CY 5010 to Fall 2026.", suggested: "Suggested: add CY 5010 to Fall 2026." },
    },
  );
});

test("the add notice uses the issue rail's words for an unmet and an unverified prerequisite (#166)", async () => {
  const catalog = await readProgramCatalog(CYBER_KEY);
  const notice = (code: string) => courseAddedNotice(catalog, firstTermPlan([code]), [code], "Fall 2026");
  assert.deepEqual(
    [notice("CY 5200"), notice("CY 5065")],
    ["CY 5200 added to Fall 2026. Prerequisite could not be verified.", "CY 5065 added to Fall 2026. Prerequisite not met."],
  );
});

test("the course picker uses the issue rail's words for an unmet and an unverified prerequisite (#172)", async () => {
  const catalog = await readProgramCatalog(CYBER_KEY);
  /**
   * The icon and the text of the prerequisite line of the Add course dialog with `code` selected for Fall 2026. Empty when the rule is met.
   * The line is in a status box. Its status region is in the page, empty, also with no course selected,
   * so a screen reader hears the line when the student selects a course (#330 UA332-3).
   */
  const pickerLine = (code: string, completedCourses: string[] = []) => {
    const plan = { ...firstTermPlan([]), completedCourses };
    function Picker() {
      const value = { ...useAppContextValue(CYBER_KEY), catalog, plan, progress: validatePlan(plan, catalog), picker: { courseCode: code } };
      return createElement(AppContext.Provider, { value }, createElement(CoursePicker));
    }
    const html = renderToStaticMarkup(createElement(Picker));
    const line = html.match(/<div class="picker-status">(?:<p class="inline-warning">(<svg(?:(?!<p[ >]).)*?<\/svg>)<span>(.*?)<\/span><\/p>)?<div role="status"><\/div><\/div>/);
    assert.ok(line, `the Add course dialog with "${code}" has the status box, with its empty status region`);
    return line[1] ? `${iconName(line[1])}: ${plainText(line[2])}` : "";
  };
  assert.deepEqual(
    { none: pickerLine(""), unverified: pickerLine("CY 5200"), placeholder: pickerLine("CIS 200M"), unmet: pickerLine("CY 5065"), met: pickerLine("CY 5065", ["CY 5010"]) },
    {
      none: "",
      // The rail's message: the headline and the rule one time, with no reason that says them again (#330 TP332-1, UA332-1).
      // "issues" fits an unmet and an unverified rule, and the icon is the rail's icon (#330 UA332-2).
      unverified: "info: Prerequisite could not be verified: (CS 2550 (minimum grade D-) OR CY 2550 (minimum grade D-) OR IA 5010 (minimum grade C-) OR CY 5010 (minimum grade C-) OR unverified requirement: graduate program admission). You can still add this course and resolve the plan check issues.",
      // A placeholder says its text one time, and its copy of the text as a corequisite is not under the prerequisite headline.
      placeholder: "info: Prerequisite could not be verified: Course details for CIS 200M are unavailable in the cached department sources. You can still add this course and resolve the plan check issues.",
      unmet: "triangle-alert: Prerequisite not met: CY 5010 (minimum grade C-). You can still add this course and resolve the plan check issues.",
      met: "",
    },
  );
});

test("the course picker gives a corequisite that is not one course in its own Info line (#330 TLPM330-3)", async () => {
  const real = await readProgramCatalog(CYBER_KEY);
  /** The icon and the text of each line in the selection box of the Add course dialog with `code` selected. `corequisites` replaces the rule of CY 5065. */
  const selectionLines = (code: string, corequisites: Course["corequisites"] = { type: "none" }) => {
    // A fixture: no real course in the committed catalogs has a corequisite of two or more courses, but the parser can give one.
    const catalog = { ...real, courses: real.courses.map((course) => (course.code === "CY 5065" ? { ...course, corequisites } : course)) };
    const plan = firstTermPlan([]);
    function Picker() {
      const value = { ...useAppContextValue(CYBER_KEY), catalog, plan, progress: validatePlan(plan, catalog), picker: { courseCode: code } };
      return createElement(AppContext.Provider, { value }, createElement(CoursePicker));
    }
    const box = renderToStaticMarkup(createElement(Picker)).match(/<div class="picker-selection">(.*?)<div class="picker-status">/)?.[1] ?? "";
    return [...box.matchAll(/<p class="inline-warning">(<svg(?:(?!<p[ >]).)*?<\/svg>)(.*?)<\/p>/g)].map((line) => `${iconName(line[1])}: ${plainText(line[2])}`);
  };
  assert.deepEqual(
    {
      any: selectionLines("CY 5065", { type: "any", items: [{ type: "course", code: "CY 5001" }, { type: "course", code: "CY 6740" }] }),
      single: selectionLines("CY 5065", { type: "course", code: "CY 5001" }),
      placeholder: selectionLines("CIS 200M"),
    },
    {
      any: ["info: Corequisite checked separately: (CY 5001 OR CY 6740)."],
      // One course: the callout names it and offers to add it, so no second line.
      single: [],
      // A placeholder repeats its prerequisite text as its corequisite, so it gets no note.
      placeholder: ["triangle-alert: External prerequisite. Not automatically eligible for degree credit."],
    },
  );
});

test("the course drawer uses the issue rail's headline for an unmet and an unverified prerequisite (#330 TP332-2)", async () => {
  const catalog = await readProgramCatalog(CYBER_KEY);
  /** The title and the text of the eligibility callout in the course drawer of `code`. */
  const callout = (code: string, completedCourses: string[] = []) => {
    const plan = { ...firstTermPlan([]), completedCourses };
    function Drawer() {
      const value = { ...useAppContextValue(CYBER_KEY), catalog, plan, progress: validatePlan(plan, catalog) };
      return createElement(AppContext.Provider, { value }, createElement(CourseDetail, { code }));
    }
    const html = renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(Drawer)));
    const match = html.match(/<div class="callout (?:callout-warning)?"><svg(?:(?!<div).)*?<\/svg><div><strong>(.*?)<\/strong><p>(.*?)<\/p>/);
    return match ? `${plainText(match[1])} | ${plainText(match[2])}` : "";
  };
  assert.deepEqual(
    { unverified: callout("CY 5200"), placeholder: callout("CIS 200M"), unmet: callout("CY 5065"), met: callout("CY 5065", ["CY 5010"]) },
    {
      // Before: "Eligibility needs advisor review" and "Prerequisites still to complete".
      unverified: "Prerequisite could not be verified | Requires one of the alternatives in (CS 2550 (minimum grade D-) OR CY 2550 (minimum grade D-) OR IA 5010 (minimum grade C-) OR CY 5010 (minimum grade C-) OR unverified requirement: graduate program admission).",
      placeholder: "Prerequisite could not be verified | Unverified requirement: Course details for CIS 200M are unavailable in the cached department sources.",
      unmet: "Prerequisite not met | Missing CY 5010 (minimum grade C-).",
      met: "Prerequisite eligible from your completed history | Completion of CY 5010 is treated as attesting the C- minimum grade.",
    },
  );
});

test("a course with an unverified prerequisite and an unmet corequisite shows the unmet rule first", async () => {
  // CY 5200's prerequisite cannot be verified (a warning). Give it a corequisite that the plan lacks (an error).
  // The card pill, the card line and the add notice must say that the course is blocked, not only "Needs review".
  const withCorequisite = (catalog: Catalog) => {
    catalog.courses.find((course) => course.code === "CY 5200")!.corequisites = { type: "course", code: "CY 5065" };
  };
  const html = await loadedBoard(CYBER_KEY, firstTermPlan(["CY 5200"]), withCorequisite);
  const { pill, card } = prerequisiteTexts(html, "CY 5200");
  const catalog = structuredClone(await readProgramCatalog(CYBER_KEY));
  withCorequisite(catalog);
  assert.deepEqual(
    { pill, card, notice: courseAddedNotice(catalog, firstTermPlan(["CY 5200"]), ["CY 5200"], "Fall 2026") },
    {
      pill: "Needs fix",
      card: "Corequisite not met. Suggested: add CY 5065 to Fall 2026.",
      notice: "CY 5200 added to Fall 2026. Corequisite not met — add CY 5065 to Fall 2026. Open Plan to apply a fix.",
    },
  );
});

test("the add notice of several courses names an unmet rule before an unverified one of an earlier course", async () => {
  // A line add puts CY 5200 (unverified prerequisite, a warning) before CY 5065 (unmet prerequisite, an error).
  // The notice must say that a course is blocked, not only that a rule could not be verified.
  const catalog = await readProgramCatalog(CYBER_KEY);
  const codes = ["CY 5200", "CY 5065"];
  assert.match(courseAddedNotice(catalog, firstTermPlan(codes), codes, "Fall 2026"), /^CY 5200 and CY 5065 added to Fall 2026\. Prerequisite not met\b/);
});

/** The "View" buttons that show in `html`, and the disclosure that holds the others. */
function viewButtons(html: string) {
  const views = (part: string) => [...part.matchAll(/<button[^>]*>(View [^<]*)<\/button>/g)].map((match) => match[1]);
  const disclosure = html.match(/<details[^>]*><summary>(.*?)<\/summary>(.*?)<\/details>/);
  return { shown: views(html.replace(/<details.*?<\/details>/g, "")), more: disclosure?.[1] ?? "", hidden: views(disclosure?.[2] ?? "").length };
}

test("a first-term issue with many courses shows a short list of View buttons and the grade one time (#166)", async () => {
  // DADS 7305 needs one of 13 courses. The first term has no earlier term for a Suggested fix, so the student got 13 View buttons.
  const dads = await loadedBoard(DEFAULT_CATALOG_KEY, firstTermPlan(["DADS 7305"]));
  const cyber = await loadedBoard(CYBER_KEY, firstTermPlan(["CY 5200"]));
  const card = (html: string, code: string) => html.match(new RegExp(`<article[^>]*id="plan-course-${code.replace(" ", "-")}"[^>]*>(.*?)</article>`))?.[1] ?? "";
  const rail = (html: string, code: string) => html.slice(html.indexOf(`<strong>${code}: prerequisite</strong>`)).split("</section>")[0]!;
  const short = { shown: ["View CS 5100", "View CS 6120", "View CS 6140"], more: "10 more courses", hidden: 10 };
  // CY 5200 has four courses: a list that short shows in full.
  const full = { shown: ["View CS 2550", "View CY 2550", "View IA 5010", "View CY 5010"], more: "", hidden: 0 };
  assert.deepEqual(
    {
      card: viewButtons(card(dads, "DADS 7305")),
      rail: viewButtons(rail(dads, "DADS 7305")),
      message: prerequisiteTexts(dads, "DADS 7305").rail,
      fourCourses: [viewButtons(card(cyber, "CY 5200")), viewButtons(rail(cyber, "CY 5200"))],
    },
    {
      card: short,
      rail: short,
      message: "Prerequisite not met: (CS 5100 OR CS 6120 OR CS 6140 OR CS 6180 OR CS 6200 OR CS 6220 OR CS 7140 OR CS 7150 OR DADS 7275 OR DADS 7650 OR IE 7275 OR IE 7300 OR IE 7615) (minimum grade C).",
      fourCourses: [full, full],
    },
  );
});

test("on a phone, no box around the page text clips overflow except html, so Chrome does not count scroll anchoring as layout shift (#147)", async () => {
  // A student scrolls to the page text while the catalog loads. When the board lands, Chrome keeps that text still (scroll anchoring).
  // But Chrome counts that adjustment as layout shift when a box around the moved text clips overflow: CLS 0.52 at 390 px
  // (docs/reviews/2026-11-21-issue147-verification.md). A clip inside the text or on the board gives no shift (artifacts/architecture-147-load-scroll-focus.html).
  // The viewport takes the overflow of html, so html alone stops the sideways page scroll.
  // Each overflow longhand or shorthand, in any case, nested rules too; not text-overflow. Cases: tests/css-clips.test.ts.
  const clipped = clippedSelectors(readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8"));
  const [universityId = "", programId = ""] = MAP_KEY.split("/");
  const params = () => Promise.resolve({ universityId, programId });
  const page = await ProgramLayout({ params: params(), children: await PlannerPage({ params: params() }) });
  // load() puts the markup in html and body, as app/layout.tsx does.
  // shortcut: server markup has no runtime state, so a selector that matches only after a script or on hover does not match here; check such a clip live.
  const $ = load(renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, page)));
  const frame = $("#planner-about-title").parentsUntil("html");
  assert.ok(frame.is(".app-shell") && frame.is("main"), "the app shell is around the page text");
  assert.ok(clipped.includes("html"), "html clips sideways overflow");
  assert.deepEqual(clipped.filter((selector) => frame.is(selector)), [], "no box around the page text clips overflow");
  // A Tailwind class ("overflow-x-clip", also with a variant such as "max-md:") or an inline style clips the same way.
  const markupClips = frame.toArray().filter((box) => classClips($(box).attr("class") ?? "") || styleClips($(box).attr("style") ?? ""));
  assert.deepEqual(markupClips.map((box) => $(box).attr("class") ?? box.tagName), [], "no class or style on a box around the page text clips overflow");
});
