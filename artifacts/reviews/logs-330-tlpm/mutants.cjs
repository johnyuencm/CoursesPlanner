// Seat mutants for #330. Each mutant replaces one exact text in one file, runs one test file, then restores the file.
// Run from the repo root: node artifacts/reviews/logs-330-tlpm/mutants.cjs
const fs = require("fs");
const { spawnSync } = require("child_process");
const M = [
  ["M1 corequisiteNote keeps a note for the same unverified text", "lib/validation.ts",
    "corequisites.type === \"unknown\" && prerequisites.type === \"unknown\" && corequisites.text === prerequisites.text", "false", "tests/validation.test.ts"],
  ["M2 requirementIssueMessage always uses expressionLabel", "lib/validation.ts",
    "const label = rule.type === \"unknown\" ? unverifiedPart(rule) : expressionLabel(rule);", "const label = expressionLabel(rule);", "tests/validation.test.ts"],
  ["M3 term total drops \"+ unknown\"", "components/planner-board.tsx",
    "${unknown ? \" + unknown\" : \"\"}", "", "tests/planner-page.test.ts"],
  ["M4 term total counts a placeholder's 0 as known", "components/planner-board.tsx",
    "return !!course && !isPlaceholderCourse(course);", "return !!course;", "tests/planner-page.test.ts"],
  ["M5 Credits filter lets a placeholder match 0", "lib/catalog-view.ts",
    "(isPlaceholderCourse(course) || Number(filters.credits)", "(Number(filters.credits)", "tests/catalog-view.test.ts"],
  ["M6 toast of a target-only path says \"along the path\"", "components/app-provider.tsx",
    "added.length === 1 && added[0] === code ?", "false ?", "tests/planner-page.test.ts"],
  ["M7 button of a target-only path says chain", "components/target-path.tsx",
    "preview.addedCodes.length === 1 && preview.addedCodes[0] === preview.code ?", "false ?", "tests/why-blocked.test.ts"],
  ["M8 picker line always uses the triangle", "components/course-dialogs.tsx",
    "ruleSeverity(prerequisite.status) === \"error\" ? <TriangleAlert size={15} /> : <Info size={15} />", "<TriangleAlert size={15} />", "tests/planner-page.test.ts"],
  ["M9 picker line outside a status box (old place, no region)", "components/course-dialogs.tsx",
    "<div className=\"picker-status\">{plainLine}<div role=\"status\">{spokenLine}</div></div>", "{plainLine}", "tests/planner-page.test.ts"],
  ["M10 plan card line always uses the triangle", "components/planner-board.tsx",
    "{issue.severity === \"warning\" ? <Info size={14} /> : <TriangleAlert size={14} />}", "<TriangleAlert size={14} />", "tests/planner-page.test.ts"],
  ["M11 mixed rail heading falls back to blocked", "components/planner-board.tsx",
    ": \"What needs attention?\"", ": \"Why is this blocked?\"", "tests/planner-page.test.ts"],
  ["M12 drawer title for an unverified rule keeps the old words", "components/course-dialogs.tsx",
    "requirementIssueHeadline({ kind: \"prerequisite\", severity: ruleSeverity(eligibility.status) })", "(eligibility.status === \"locked\" ? \"Prerequisites still to complete\" : \"Eligibility needs advisor review\")", "tests/planner-page.test.ts"],
  ["M13 external target blocked reason ignores the placeholder", "lib/plan.ts",
    "isPlaceholderCourse(course) ? \"not in this catalog\" : \"an external prerequisite\"", "\"an external prerequisite\"", "tests/roadmaps-selector.test.ts"],
  ["M14 short cause without unique()", "lib/validation.ts",
    "unique(unverifiedParts(issue.kind === \"corequisite\" ? course.corequisites : course.prerequisites))", "unverifiedParts(issue.kind === \"corequisite\" ? course.corequisites : course.prerequisites)", "tests/validation.test.ts"],
  ["M15 path why line drops the corequisite note", "lib/plan.ts",
    "if (note) why.push(note);", "", "tests/target-path.test.ts"],
  ["M16 showPlanIssues scrolls the heading, not the count line", "components/planner-board.tsx",
    "document.querySelector<HTMLElement>(\".audit-heading\")", "document.getElementById(\"plan-issue-heading\")", "tests/set-target-focus.test.ts"],
  ["M17 Credits options keep the placeholder 0", "components/courses-explorer.tsx",
    "catalog.courses.filter((course) => !isPlaceholderCourse(course)).flatMap", "catalog.courses.flatMap", "tests/catalog-view.test.ts"],
  ["M18 creditsLabel ignores the placeholder", "lib/course-pages.ts",
    "return `${creditLabel(course)} ${course.credits", "return `${course.credits} ${course.credits", "tests/quarter-calendar.test.ts"],
  ["M19 placeholder mark loses its last words (scraper and check drift apart)", "lib/placeholder-course.ts",
    "return `Course details for ${code} ${PLACEHOLDER_MARK}`;", "return `Course details for ${code} are unavailable in the cached sources.`;", "tests/scraper.test.ts"],
  ["M20 picker evaluates the full eligibility (corequisite note back under the prerequisite line)", "lib/validation.ts",
    "return [`${requirementIssueHeadline({ kind, severity: ruleSeverity(result.status) })}: ${label}.`, ...result.reasons.slice(1)].join(\" \");", "return [`${requirementIssueHeadline({ kind, severity: ruleSeverity(result.status) })}: ${label}.`, ...result.reasons].join(\" \");", "tests/planner-page.test.ts"],
];
let killed = 0;
for (const [name, file, from, to, testFile] of M) {
  const orig = fs.readFileSync(file, "utf8");
  if (orig.split(from).length !== 2) { console.log(`${name}: SKIP, text not found once`); continue; }
  fs.writeFileSync(file, orig.replace(from, to));
  try {
    const r = spawnSync("npx", ["tsx", "--test", testFile], { encoding: "utf8" });
    const fail = Number((r.stdout.match(/^# fail (\d+)/m) || [])[1] ?? -1);
    const verdict = r.status !== 0 ? `killed, ${fail} fail` : "SURVIVED";
    if (r.status !== 0) killed++;
    console.log(`${name} | ${file} | ${testFile} | ${verdict}`);
  } finally { fs.writeFileSync(file, orig); }
}
console.log(`${killed} of ${M.length} killed`);
