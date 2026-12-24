// Pathways per program (#73): pathway files are optional and keyed by catalog key.
// A program with no pathway file has no pathways, so it never shows the pathways of another program.
import { strict as assert } from "node:assert";
import test from "node:test";
import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

import OverviewPage from "../app/[universityId]/[programId]/page";
import CoursePage from "../app/[universityId]/[programId]/courses/[code]/page";
import PathwaysPage, { generateMetadata as pathsMetadata } from "../app/[universityId]/[programId]/pathways/page";
import PathwayPage, { generateMetadata as pathMetadata, generateStaticParams as pathParams } from "../app/[universityId]/[programId]/pathways/[id]/page";
import { PathwaysWorkspace } from "../components/pathways-workspace";
import sitemap from "../app/sitemap";
import { AppContext, AppProvider, useApp, useAppContextValue } from "../components/app-provider";
import { AppShell } from "../components/app-shell";
import { CourseCard } from "../components/course-card";
import { CATALOGS, DEFAULT_CATALOG_KEY, writeCatalogValue } from "../lib/catalog-key";
import { SITE_URL, courseSlug, isUnknownProgramPath, programPagePaths, publicCourses } from "../lib/course-pages";
import { PERSONA_PROMPT } from "../lib/pathway-overlay";
import { programPathways } from "../lib/pathways";
import { readProgramCatalog } from "../lib/program-catalog";
import type { Catalog } from "../lib/types";
import { createFakeDom } from "./fake-dom";

const MSCS = programPathways(DEFAULT_CATALOG_KEY);
const MAP_KEYS = Object.keys(CATALOGS).filter((key) => key !== DEFAULT_CATALOG_KEY);

/** Route params of the program `key`. */
function params(key: string) {
  const [universityId = "", programId = ""] = key.split("/");
  return { universityId, programId };
}

/** Server HTML of a program page, with the first state of the provider (the catalog still loads). */
function serverHtml(key: string, page: ReactNode): string {
  function Page() {
    return createElement(AppContext.Provider, { value: useAppContextValue(key) }, page);
  }
  return renderToStaticMarkup(createElement(Page));
}

/** The server HTML of `page` in the program shell, as the program layout renders it. The catalog still loads. */
function shellHtml(key: string, page: ReactNode): string {
  return serverHtml(key, createElement(AppRouterContext.Provider, { value: {} as never },
    createElement(AppShell, { university: "University", program: "Program", shortName: "Program", children: page })));
}

/** The first course of the MSCS Seattle paths that has a course page in `catalog`. */
function sharedCourse(catalog: Catalog) {
  const code = MSCS.flatMap((pathway) => pathway.groups.flatMap((group) => group.courses))
    .find((item) => publicCourses(catalog).some((course) => course.code === item));
  assert.ok(code, "no course of the MSCS Seattle paths has a page here");
  return catalog.courses.find((course) => course.code === code)!;
}

/**
 * Mounts `view` in the program shell of `key` with React's client renderer, as a visit to the program does, and returns the page text.
 * fetch is the system boundary: the catalog request answers with the catalog of `key`.
 * `seed` writes browser storage before the visit, as an earlier visit did.
 * The visit unmounts before it returns, so a test can make two visits.
 */
async function visit(key: string, view: ReactNode, seed: (storage: Storage) => void = () => {}) {
  const { document, window } = createFakeDom();
  seed(window.localStorage as unknown as Storage);
  const catalog = await readProgramCatalog(key);
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, self: globals.self, document: globals.document, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  const response = { ok: true, headers: { get: () => null }, json: async () => catalog };
  Object.assign(globals, { window, self: globalThis, document, IS_REACT_ACT_ENVIRONMENT: true, fetch: () => Promise.resolve(response) });
  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  try {
    const shell = createElement(AppShell, { university: "University", program: "Program", shortName: "Program", children: view });
    await act(async () => root.render(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(AppProvider, { catalogKey: key, children: shell }))));
    // The provider reads the answer over a few promise steps. A timer runs after all of them.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    return document.body.textContent;
  } finally {
    await act(async () => root.unmount());
    Object.assign(globals, saved);
  }
}

test("MSCS Seattle keeps its pathways under its catalog key, and every other key has none (#73)", () => {
  assert.deepEqual(MSCS.map((pathway) => pathway.id),
    ["robotics-software-engineer", "machine-learning", "systems", "general-software-engineer", "data-engineering"]);
  assert.equal(MAP_KEYS.length, 4, "the four Map-tier programs of #74");
  // An old catalog id, a key that no catalog has, and names that every object has are not catalog keys.
  for (const key of [...MAP_KEYS, "neu-mscs-seattle", "northeastern/no-such-program", "", "__proto__", "constructor", "toString"]) {
    assert.deepEqual(programPathways(key), [], key);
  }
});

test("every course of the paths of a program has a course page in that program (#73)", async () => {
  // A path page links each course to its page. A course with no page would show as a bare code (thin content).
  for (const key of Object.keys(CATALOGS)) {
    const pages = new Set(publicCourses(await readProgramCatalog(key)).map((course) => course.code));
    for (const pathway of programPathways(key)) {
      for (const code of pathway.groups.flatMap((group) => group.courses)) assert.ok(pages.has(code), `${key}, ${pathway.id}: ${code}`);
    }
  }
});

test("MSCS Seattle keeps its path pages, path links and the paths of each course (#73)", async () => {
  const key = DEFAULT_CATALOG_KEY;
  const program = `/${key}`;
  assert.deepEqual((await pathParams({ params: params(key) })).map(({ id }) => id), MSCS.map((pathway) => pathway.id));
  const pages = new Set(programPagePaths(key, await readProgramCatalog(key)));
  for (const pathway of MSCS) assert.equal(isUnknownProgramPath(`${program}/pathways/${pathway.id}`, pages), false, pathway.id);
  const urls = (await sitemap()).map(({ url }) => url);
  for (const path of ["/pathways", "/pathways/systems"]) assert.ok(urls.includes(`${SITE_URL}${program}${path}`), path);
  const metadata = await pathsMetadata({ params: Promise.resolve(params(key)) });
  assert.equal(metadata.robots, undefined);
  assert.match(String(metadata.description), /machine learning, systems, data engineering, robotics and general software engineering/);
  assert.equal((await pathMetadata({ params: Promise.resolve({ ...params(key), id: "systems" }) })).robots, undefined);
  for (const page of [await OverviewPage({ params: Promise.resolve(params(key)) }), await PathwaysPage({ params: Promise.resolve(params(key)) })]) {
    const html = serverHtml(key, page);
    for (const pathway of MSCS) assert.ok(html.includes(`href="${program}/pathways/${pathway.id}"`), pathway.id);
  }
  const course = renderToStaticMarkup(await CoursePage({ params: Promise.resolve({ ...params(key), code: "cs-5335" }) }));
  assert.match(course, /Paths that use it.*Robotics Software Engineer/);
});

for (const key of MAP_KEYS) {
  test(`${key} has no pathway file, so no page shows the paths of another program (#73)`, async () => {
    const catalog = await readProgramCatalog(key);
    const program = `/${key}`;
    // The Paths page stays, with an empty state. No path page exists: worker.ts and the route both answer 404.
    const pages = new Set(programPagePaths(key, catalog));
    assert.equal(isUnknownProgramPath(`${program}/pathways`, pages), false);
    for (const pathway of MSCS) assert.equal(isUnknownProgramPath(`${program}/pathways/${pathway.id}`, pages), true, pathway.id);
    assert.deepEqual(await pathParams({ params: params(key) }), []);
    await assert.rejects(PathwayPage({ params: Promise.resolve({ ...params(key), id: "systems" }) }), { digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
    // An empty Paths page is thin content: it gets noindex and stays out of the sitemap.
    const metadata = await pathsMetadata({ params: Promise.resolve(params(key)) });
    assert.deepEqual(metadata.robots, { index: false, follow: true });
    assert.doesNotMatch(String(metadata.description), /machine learning|robotics/i);
    const urls = (await sitemap()).map(({ url }) => url);
    assert.ok(urls.includes(`${SITE_URL}${program}/courses`), "the other pages of the program stay in the sitemap");
    assert.ok(!urls.some((url) => url.startsWith(`${SITE_URL}${program}/pathways`)), "a Paths page is in the sitemap");
    // Overview and Paths list no path of MSCS Seattle. Path names can be course titles too ("Machine Learning"), so look for the descriptions.
    for (const page of [await OverviewPage({ params: Promise.resolve(params(key)) }), await PathwaysPage({ params: Promise.resolve(params(key)) })]) {
      const html = serverHtml(key, page);
      for (const pathway of MSCS) assert.ok(!html.includes(pathway.description), pathway.id);
      assert.ok(!html.includes(`${program}/pathways/`), "a link to a path page");
    }
    // A course that the MSCS Seattle paths use names no path on its page here.
    const slug = courseSlug(sharedCourse(catalog).code, catalog);
    assert.ok(urls.includes(`${SITE_URL}${program}/courses/${slug}`), slug);
    const course = renderToStaticMarkup(await CoursePage({ params: Promise.resolve({ ...params(key), code: slug }) }));
    assert.doesNotMatch(course, /Paths that use it/);
  });
}

test("a program with no pathway file shows an empty state on Paths and no persona control, also before the catalog loads (#73)", async () => {
  const select = `aria-label="${PERSONA_PROMPT}"`;
  const mscs = shellHtml(DEFAULT_CATALOG_KEY, await PathwaysPage({ params: Promise.resolve(params(DEFAULT_CATALOG_KEY)) }));
  assert.ok(mscs.includes(select), "MSCS Seattle keeps the Become control");
  for (const pathway of MSCS) assert.ok(mscs.includes(`<option value="${pathway.id}">${pathway.name}</option>`), pathway.id);
  assert.ok(!mscs.includes("No suggested paths for this program yet"));
  for (const key of MAP_KEYS) {
    const html = shellHtml(key, await PathwaysPage({ params: Promise.resolve(params(key)) }));
    assert.ok(html.includes("No suggested paths for this program yet"), `${key}: no empty state`);
    assert.ok(html.includes(`href="/${key}/explore"`), `${key}: the empty state links to the course map`);
    assert.ok(!html.includes(select), `${key}: a persona control shows`);
    assert.ok(!html.includes("Loading the course catalog"), `${key}: the empty state waits for the catalog`);
    for (const pathway of MSCS) assert.ok(!html.includes(pathway.description) && !html.includes(`value="${pathway.id}"`), `${key}: ${pathway.id}`);
  }
});

test("pathway edits are stored per catalog key, and a program with no pathway file never shows them (#73)", async () => {
  const named = (name: string) => [{ ...MSCS[0]!, name }, ...MSCS.slice(1)];
  const seed = (storage: Storage) => {
    writeCatalogValue(storage, "pathways", DEFAULT_CATALOG_KEY, JSON.stringify(named("My robotics path")));
    // Before #73, every program showed the MSCS Seattle paths, so a person could save edits of them under another key.
    writeCatalogValue(storage, "pathways", MAP_KEYS[0]!, JSON.stringify(named("Boston robotics path")));
  };
  const mscs = await visit(DEFAULT_CATALOG_KEY, createElement(PathwaysWorkspace), seed);
  assert.ok(mscs.includes("My robotics path"), "MSCS Seattle shows the edits saved under its key");
  assert.ok(!mscs.includes("Boston robotics path"), "MSCS Seattle shows the edits of another key");
  const boston = await visit(MAP_KEYS[0]!, createElement(PathwaysWorkspace), seed);
  assert.ok(boston.includes("No suggested paths for this program yet"), "no empty state after the saved edits load");
  for (const text of ["My robotics path", "Boston robotics path", "Edit suggestions", ...MSCS.map((pathway) => pathway.description)]) {
    assert.ok(!boston.includes(text), text);
  }
});

test("a career target is restored only when it is a path of the program (#73)", async () => {
  // Explore shows the persona overlay for a career target, so a target from the MSCS Seattle paths must not come back elsewhere.
  function CareerTarget() {
    return createElement("output", null, `career target: ${useApp().careerTargetId ?? "none"}`);
  }
  const seed = (storage: Storage) => {
    for (const key of [DEFAULT_CATALOG_KEY, MAP_KEYS[0]!]) writeCatalogValue(storage, "career-target", key, "systems");
  };
  assert.match(await visit(DEFAULT_CATALOG_KEY, createElement(CareerTarget), seed), /career target: systems/);
  assert.match(await visit(MAP_KEYS[0]!, createElement(CareerTarget), seed), /career target: none/);
});

test("a course card counts the paths of its own program only, and has no path row in a program with none (#73)", async () => {
  const mscs = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const card = serverHtml(DEFAULT_CATALOG_KEY, createElement(CourseCard, { course: mscs.courses.find((course) => course.code === "CS 5335")! }));
  assert.match(card, /<dt>Required by<\/dt><dd>\d+ pathways?<\/dd>/);
  for (const key of MAP_KEYS) {
    const catalog = await readProgramCatalog(key);
    const html = serverHtml(key, createElement(CourseCard, { course: sharedCourse(catalog) }));
    assert.ok(html.includes("<dt>Prereqs</dt>"), `${key}: the card shows its other facts`);
    assert.ok(!html.includes("Required by"), `${key}: the card counts paths`);
  }
});
