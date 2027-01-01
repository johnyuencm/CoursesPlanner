import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import test, { type TestContext } from "node:test";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

import { AppProvider, useApp } from "../components/app-provider";
import { AppShell } from "../components/app-shell";
import { PlanBackup } from "../components/plan-backup";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { readProgramCatalog } from "../lib/program-catalog";
import { createFakeDom } from "./fake-dom";

// The Audit-tier catalog of the default program (data/catalog.json) is the 2026-2027 edition.
const KEY = DEFAULT_CATALOG_KEY;
const PLAN = { version: 1, completedCourses: ["CS 5010"], waivedCourses: [], completedCredits: { "CS 5010": 4 }, semesters: [] };
const RESTORED = "Backup restored and saved on this device.";

/** Waits one macrotask at a time, at most 100 times, until `done()`. React flushes its work after each wait. */
async function settle(done: () => boolean) {
  for (let wait = 0; wait < 100 && !done(); wait++) await act(() => new Promise<void>((resolve) => setImmediate(resolve)));
}

/** The backup panel in the real provider and shell, after the plan and the catalog load. fetch is the system boundary. */
async function backupPage(t: TestContext) {
  const catalog = await readProgramCatalog(KEY);
  const { document, window } = createFakeDom();
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, self: globals.self, document: globals.document, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  // `self`: the Link that Node loads waits for requestIdleCallback, and its polyfill calls self.setTimeout.
  Object.assign(globals, { window, self: globalThis, document, IS_REACT_ACT_ENVIRONMENT: true, fetch: async () => Response.json(catalog) });
  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  // Unmount first, then give the globals back: React reads the window while it unmounts.
  t.after(async () => {
    await act(async () => root.unmount());
    Object.assign(globals, saved);
  });
  let app: ReturnType<typeof useApp> | undefined;
  function Probe() {
    app = useApp();
    return null;
  }
  const page = [createElement("h1", { key: "heading" }, "Build your plan"), createElement(PlanBackup, { key: "backup" }), createElement(Probe, { key: "probe" })];
  const shell = createElement(AppShell, { university: "Northeastern University", program: "Computer Science, MSCS", shortName: "MSCS", children: page });
  // The shell calls useRouter(), which needs a mounted app router. Nothing here navigates.
  await act(async () => root.render(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(AppProvider, { catalogKey: KEY, children: shell }))));
  await settle(() => Boolean(app?.hydrated && app.catalog));
  const elements = () => [...document.elements()];
  const button = (label: string) => elements().find((element) => element.nodeName === "BUTTON" && element.textContent.trim() === label);
  const statusLine = () => elements().find((element) => element.nodeName === "P" && element.getAttribute("role") === "status" && element.closest(".planner-backup"));
  return {
    app: () => app!,
    button,
    /** The status line of the backup panel. */
    status: () => statusLine()?.textContent,
    /** The links in the status line of the backup panel. */
    links: () => [...(statusLine()?.elements() ?? [])].filter((element) => element.nodeName === "A"),
    /** The toast in one live region of the shell: "alert" holds a warning, "status" any other toast. */
    toast: (region: "alert" | "status") => elements().find((element) => element.getAttribute("role") === region && element.closest(".announcement"))?.querySelector(".toast") ?? null,
    /** The student chooses a file with `text` in the file dialog of Restore backup. The restore reads it, then the button is Restore backup again. */
    async restore(text: string) {
      const input = elements().find((element) => element.getAttribute("aria-label") === "Choose a plan backup JSON file");
      assert.ok(input, "the panel has its file input");
      Object.assign(input, { files: [new File([text], "coursesplanner-plan-backup.json", { type: "application/json" })] });
      await act(async () => input.dispatch("change"));
      await settle(() => button("Restore backup") !== undefined);
    },
  };
}

test("Download backup names the program and its catalog edition, and a restore of that file has no warning (#77)", async (t) => {
  const page = await backupPage(t);
  // The download link is the system boundary: keep the file that the browser would save.
  const files: Blob[] = [];
  t.mock.method(URL, "createObjectURL", (blob: Blob) => { files.push(blob); return "blob:backup"; });
  t.mock.method(URL, "revokeObjectURL", () => {});
  await act(async () => page.button("Download backup")!.click());
  assert.equal(files.length, 1, "Download backup saves one file");
  const text = await files[0]!.text();
  const backup = JSON.parse(text);
  assert.equal(backup.catalogKey, KEY);
  assert.equal(backup.edition, "2026-2027");

  await page.restore(text);
  assert.equal(page.toast("status")?.querySelector("span")?.textContent, RESTORED);
  assert.equal(page.toast("alert"), null, "the restore has no warning");
  assert.equal(page.status(), "");
});

test("a failed Download shows plain words with no field path, and the raw error goes to the console (#352)", async (t) => {
  const logged: unknown[][] = [];
  t.mock.method(console, "error", (...args: unknown[]) => { logged.push(args); });
  const page = await backupPage(t);
  // No control of the app makes a plan that fails its check. The context can, so the test reaches the failure of Download.
  await act(async () => page.app().setCourseStatus("not a code", "completed", 4));
  await act(async () => page.button("Download backup")!.click());
  assert.equal(page.status(), "Backup could not be created: This plan has data that this app cannot put in a backup file.");
  assert.doesNotMatch(page.status()!, /\bplan\.\w/, "no field path");
  assert.ok(logged.some(([text, error]) => text === "The backup was not created." && error instanceof Error && error.cause instanceof Error && error.cause.message.startsWith("Invalid saved plan at plan.completedCourses")), "the raw error goes to the console");
});

test("a backup of an older catalog edition restores with a warning toast that keeps Undo (#77)", async (t) => {
  const page = await backupPage(t);
  const before = page.app().plan;
  await page.restore(JSON.stringify({ ...PLAN, catalogKey: KEY, edition: "2025-2026" }));
  assert.deepEqual(page.app().plan, PLAN, "the backup replaces the plan");
  const toast = page.toast("alert");
  assert.equal(toast?.querySelector("span")?.textContent, `${RESTORED} This backup was made for the 2025-2026 catalog. This program uses the 2026-2027 catalog, so some rules may have changed.`);
  assert.equal(page.toast("status"), null);
  assert.equal(page.status(), "");
  const undo = [...toast!.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent === "Undo");
  assert.ok(undo, "the warning toast keeps Undo");
  await act(async () => undo.click());
  assert.deepEqual(page.app().plan, before, "Undo puts the earlier plan back");
});

test("a backup file from before #77 restores with a warning to check that the plan is for this program (#77)", async (t) => {
  const page = await backupPage(t);
  await page.restore(JSON.stringify(PLAN));
  assert.deepEqual(page.app().plan, PLAN);
  assert.equal(page.toast("alert")?.querySelector("span")?.textContent, `${RESTORED} This backup does not name its program or catalog edition. Check that the plan is for this program.`);
});

test("restore refuses a backup of another program and links to the planner of that program; the plan stays as it was (#77, #352)", async (t) => {
  t.mock.method(console, "error", () => {});
  const page = await backupPage(t);
  const before = page.app().plan;
  await page.restore(JSON.stringify({ ...PLAN, catalogKey: "northeastern/cybersecurity-ms-429a5fa183", edition: "2026-2027" }));
  assert.equal(
    page.status(),
    "Backup could not be restored: This backup is for another program. Open the planner of northeastern/cybersecurity-ms-429a5fa183, then restore the backup there. Your current plan is unchanged.",
  );
  // The catalog key is the route, so the link needs no catalog load (#352).
  // `text-link`: the link style of the app. A link with no class looks like the text around it (app/globals.css).
  // The link text names the program, so the link is clear also in a list of links (#352 review).
  assert.deepEqual(page.links().map((link) => [link.textContent, link.getAttribute("href"), link.getAttribute("class")]), [["Open the planner of northeastern/cybersecurity-ms-429a5fa183", "/northeastern/cybersecurity-ms-429a5fa183/planner", "text-link"]]);
  assert.equal(page.app().plan, before, "the plan is the same object");
  assert.equal(page.toast("alert"), null);
  assert.equal(page.toast("status"), null);
});

/** The contrast ratio of two #rrggbb colors (WCAG 2). */
function contrast(one: string, two: string): number {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const [light, dark] = [luminance(one), luminance(two)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}

test("a link in the backup panel looks like a link: the link color, an underline at all times, and the focus ring (#352)", () => {
  // `a` has the color of its text and no underline (app/globals.css). The first refusal link looked like plain grey text (#352 review).
  const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
  assert.match(css, /\.text-button, \.text-link \{[^}]*color: var\(--red-dark\);/, "a text link has the link color");
  // In a sentence, the link flows with the text, has its size, and has an underline also with no hover, so it does not need color alone.
  assert.match(css, /\.planner-backup \.text-link \{ display: inline; font-size: inherit; text-decoration: underline; text-underline-offset: 3px; \}/, "the link in the panel is inline and underlined");
  assert.match(css, /:focus-visible \{ outline: 2px solid var\(--focus\); outline-offset: 2px; \}/, "the link has the focus ring of the app");
  const token = (name: string) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))?.[1] ?? "";
  for (const background of ["surface", "paper"]) {
    assert.ok(contrast(token("red-dark"), token(background)) >= 4.5, `the link color has 4.5:1 or more on --${background}`);
  }
});

test("no message of a failed restore shows a field path, each sentence ends with a period, and the raw error goes to the console (#352)", async (t) => {
  // The console is for developers: the raw error goes there, and the panel shows plain words (#145).
  const logged: unknown[][] = [];
  t.mock.method(console, "error", (...args: unknown[]) => { logged.push(args); });
  const page = await backupPage(t);
  const before = page.app().plan;
  const backup = (fields: Record<string, unknown>) => JSON.stringify({ ...PLAN, catalogKey: KEY, edition: "2026-2027", ...fields });
  // A format error gets plain words and one recovery step. The step fits a damaged file of this program too (#352 review).
  const unreadable = "This file is not a plan backup that this app can read. Choose another backup file, or download a new backup from the program it belongs to.";
  const reasons: [file: string, reason: string][] = [
    ["not json", unreadable],
    ["[]", unreadable],
    [backup({ catalogKey: "nowhere" }), unreadable],
    [backup({ edition: " 2026-2027" }), unreadable],
    [backup({ version: 2 }), unreadable],
    [backup({ completedCourses: ["not a code"] }), unreadable],
    // A file from before #77 has no catalog key.
    [JSON.stringify({ ...PLAN, semesters: [{ id: "fall", name: " Fall", type: "academic", courses: [] }] }), unreadable],
    [backup({ catalogKey: "northeastern/cybersecurity-ms-429a5fa183" }), "This backup is for another program. Open the planner of northeastern/cybersecurity-ms-429a5fa183, then restore the backup there."],
    [backup({ catalogKey: "nowhere/none" }), "This backup is for a program that this app does not have (nowhere/none). Choose another backup file."],
    [" ".repeat(1_000_001), "the file is larger than 1 MB."],
  ];
  for (const [file, reason] of reasons) {
    await page.restore(file);
    assert.equal(page.status(), `Backup could not be restored: ${reason} Your current plan is unchanged.`, file.slice(0, 60));
    assert.doesNotMatch(page.status()!, /\bplan\.\w/, "no field path");
  }
  assert.equal(page.app().plan, before, "the plan is the same object");
  assert.ok(logged.some((args) => args.some((arg) => arg instanceof Error && arg.cause instanceof Error && arg.cause.message === "Invalid saved plan at plan.edition: expected trimmed text from 1 to 100 characters")), "the raw error goes to the console");
});

test("restore refuses a backup of a program that this app does not have, gives one step, and does not tell the student to open it (#352)", async (t) => {
  t.mock.method(console, "error", () => {});
  const page = await backupPage(t);
  const before = page.app().plan;
  await page.restore(JSON.stringify({ ...PLAN, catalogKey: "nowhere/none", edition: "2026-2027" }));
  // The student cannot open that program, so the step is to choose another file (#352 review).
  assert.equal(page.status(), "Backup could not be restored: This backup is for a program that this app does not have (nowhere/none). Choose another backup file. Your current plan is unchanged.");
  assert.doesNotMatch(page.status()!, /open/i, "the student cannot open that program");
  assert.deepEqual(page.links(), [], "no link");
  assert.equal(page.app().plan, before, "the plan is the same object");
});
