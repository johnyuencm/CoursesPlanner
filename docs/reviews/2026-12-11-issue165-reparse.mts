// Offline re-parse of the published roadmap snapshots for #165.
// Usage: npx tsx docs/reviews/2026-12-11-issue165-reparse.mts <repoRoot>
//
// The roadmap crawler (catalog-service/roadmaps.ts) needs the network, and git does not track
// its raw course pages. So this script runs the crawler's own per-course parse steps on the
// requirement text that each snapshot already holds. It never fetches.
// - Parses prerequisiteText and corequisiteText with the adapter's layout, as parseCourses does.
// - Rebuilds the course uncertainties and the uncertain-course warning, as parseCourses and crawlRoadmaps do.
// - Stops if a course code set changes: graph scope and unlocks then need a real crawl.
// - Keeps lastUpdated: the catalog text is from the same crawl; only its parse changes.
// - Writes the report with roadmapReport, as crawlRoadmaps does.
// Running it again changes nothing. data/catalog.json is not in scope here: refreshCatalog rebuilds
// it from the tracked raw pages (docs/reviews/2026-11-08-issue78-offline-proof.mts).
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

const [repo] = process.argv.slice(2);
if (!repo) throw new Error("Usage: tsx 2026-12-11-issue165-reparse.mts <repoRoot>");
const load = (rel: string) => import(pathToFileURL(path.join(repo, rel)).href);
const { parseRequirement } = await load("scraper/parser.ts");
const { COURSELEAF_CONFIGS, courseLeafLayout } = await load("catalog-service/courseleaf.ts");
const { json } = await load("catalog-service/refresh.ts");
const { roadmapReport } = await load("catalog-service/roadmaps.ts");
const { validateProgramRoadmap } = await load("lib/catalog.ts");
const { isPlaceholderCourse } = await load("lib/course-pages.ts");

type Expression = { type: string; text?: string; code?: string; items?: Expression[] };
type Course = Record<string, any> & { code: string; prerequisites: Expression; corequisites: Expression; uncertainties: string[] };

const unknownTexts = (expression: Expression): string[] =>
  expression.type === "unknown" ? [expression.text!] : (expression.items ?? []).flatMap(unknownTexts);
const codes = (expression: Expression): string[] =>
  [...new Set(expression.type === "course" ? [expression.code!] : (expression.items ?? []).flatMap(codes))].sort();
const unknownNodes = (courses: Course[]) =>
  courses.flatMap((course) => [...unknownTexts(course.prerequisites), ...unknownTexts(course.corequisites)]);
const gradeNodes = (courses: Course[]) =>
  unknownNodes(courses).filter((text) => /^[\s,;:.]*with\s+a\s+minimum\s+grade/i.test(text)).length;
const uncertainCourses = (courses: Course[]) => courses.filter((course) => course.uncertainties.length).length;
const countWarning = (count: number) =>
  `${count} courses have unavailable details or conservatively parsed prerequisite/corequisite clauses; inspect course uncertainties.`;
const readOptional = (file: string) => readFile(file, "utf8").catch(() => undefined);

const universities = JSON.parse(await readFile(path.join(repo, "catalog-service/universities.json"), "utf8"));
const published: string[] = JSON.parse(await readFile(path.join(repo, "data/published.json"), "utf8"));

for (const key of published) {
  const [universityId, programId] = key.split("/");
  const roadmapFile = path.join(repo, "data/catalogs", universityId, "roadmaps", `${programId}.json`);
  const reportFile = path.join(repo, "data/catalogs", universityId, "reports", `${programId}.json`);
  const roadmapText = await readFile(roadmapFile, "utf8");
  const roadmap = JSON.parse(roadmapText);
  const config = COURSELEAF_CONFIGS.find(
    (candidate: { id: string; aliases: string[] }) =>
      `courseleaf-${candidate.id}` === roadmap.adapter || candidate.aliases.includes(roadmap.adapter),
  );
  assert(config, `${key}: adapter ${roadmap.adapter} has no CourseLeaf config`);
  const layout = courseLeafLayout(config);

  const changed: string[] = [];
  const courses: Course[] = roadmap.courses.map((course: Course) => {
    if (isPlaceholderCourse(course)) return course; // externalPlaceholder output: no catalog text to parse
    const prerequisites = parseRequirement(course.prerequisiteText, layout);
    const corequisites = parseRequirement(course.corequisiteText, layout);
    const uncertainties = [
      ...unknownTexts(prerequisites).map((text) => `Prerequisite clause not fully understood: ${text}`),
      ...unknownTexts(corequisites).map((text) => `Corequisite clause not fully understood: ${text}`),
    ];
    if (isDeepStrictEqual(prerequisites, course.prerequisites) && isDeepStrictEqual(corequisites, course.corequisites)) {
      // Self-check: the uncertainty rule above is the generator's rule.
      assert.deepEqual(uncertainties, course.uncertainties, `${key} ${course.code}: uncertainties differ from parseCourses`);
      return course;
    }
    assert.deepEqual(codes(prerequisites), course.prerequisiteCodes, `${key} ${course.code}: prerequisite codes changed; run a real crawl`);
    assert.deepEqual(codes(corequisites), course.corequisiteCodes, `${key} ${course.code}: corequisite codes changed; run a real crawl`);
    changed.push(course.code);
    return { ...course, prerequisites, corequisites, uncertainties };
  });

  // The crawler's uncertain-course warning, counted again. The other warnings stay as they are.
  const before = uncertainCourses(roadmap.courses);
  const after = uncertainCourses(courses);
  const index = roadmap.warnings.indexOf(countWarning(before));
  assert(before === 0 ? index === -1 : index !== -1, `${key}: no warning names ${before} uncertain courses`);
  assert(index !== -1 || after === 0, `${key}: new uncertain courses need a real crawl`);
  const warnings = roadmap.warnings.flatMap((warning: string, position: number) =>
    position !== index ? [warning] : after ? [countWarning(after)] : [],
  );

  const next = { ...roadmap, courses, warnings };
  const university = universities.find((candidate: { id: string }) => candidate.id === universityId);
  validateProgramRoadmap(next, university?.crawl?.allowedOrigins ?? []);
  const nextRoadmapText = json(next);
  if (nextRoadmapText !== roadmapText) await writeFile(roadmapFile, nextRoadmapText);

  const reportText = await readOptional(reportFile);
  let reportLine = "report=none";
  if (reportText !== undefined) {
    // Self-check: the committed report is what roadmapReport writes for the committed roadmap.
    assert.equal(json(roadmapReport(roadmap)), reportText, `${key}: committed report is not roadmapReport output`);
    const nextReportText = json(roadmapReport(next));
    if (nextReportText !== reportText) await writeFile(reportFile, nextReportText);
    reportLine = `reportUnknownClauses=${roadmapReport(roadmap).unknownClauses.length}->${roadmapReport(next).unknownClauses.length}`;
  }

  console.log(
    `${key}: reparsed=[${changed.join(", ")}] unknownNodes=${unknownNodes(roadmap.courses).length}->${unknownNodes(courses).length}` +
      ` gradeNodes=${gradeNodes(roadmap.courses)}->${gradeNodes(courses)} uncertainCourses=${before}->${after}` +
      ` ${reportLine} rewritten=${nextRoadmapText !== roadmapText}`,
  );
}
