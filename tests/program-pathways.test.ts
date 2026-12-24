// Pathways per program (#73): pathway files are optional and keyed by catalog key.
// A program with no pathway file has no pathways, so it never shows the pathways of another program.
import { strict as assert } from "node:assert";
import test from "node:test";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import OverviewPage from "../app/[universityId]/[programId]/page";
import CoursePage from "../app/[universityId]/[programId]/courses/[code]/page";
import PathwaysPage, { generateMetadata as pathsMetadata } from "../app/[universityId]/[programId]/pathways/page";
import PathwayPage, { generateMetadata as pathMetadata, generateStaticParams as pathParams } from "../app/[universityId]/[programId]/pathways/[id]/page";
import sitemap from "../app/sitemap";
import { AppContext, useAppContextValue } from "../components/app-provider";
import { CATALOGS, DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { SITE_URL, courseSlug, isUnknownProgramPath, programPagePaths, publicCourses } from "../lib/course-pages";
import { programPathways } from "../lib/pathways";
import { readProgramCatalog } from "../lib/program-catalog";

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
    const shared = MSCS.flatMap((pathway) => pathway.groups.flatMap((group) => group.courses))
      .find((code) => publicCourses(catalog).some((course) => course.code === code));
    assert.ok(shared, "no course of the MSCS Seattle paths has a page here");
    const slug = courseSlug(shared, catalog);
    assert.ok(urls.includes(`${SITE_URL}${program}/courses/${slug}`), slug);
    const course = renderToStaticMarkup(await CoursePage({ params: Promise.resolve({ ...params(key), code: slug }) }));
    assert.doesNotMatch(course, /Paths that use it/);
  });
}
