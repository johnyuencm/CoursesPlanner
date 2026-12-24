// Mutation check for #214: put back each old text (or a wrong fix), run the page test, and restore the file.
// Run from the repository root: node artifacts/issue-214/mutation.cjs
const { readFileSync, writeFileSync } = require("node:fs");
const { spawnSync } = require("node:child_process");

const mutations = [
  { name: "M1 rail shows the kind id again (the old bug)", file: "components/planner-board.tsx",
    from: "{issue.courseCode}: {PLAN_ISSUE_LABELS[issue.kind]}", to: "{issue.courseCode}: {issue.kind}" },
  { name: "M2 wrong rail label for an unknown course", file: "lib/validation.ts",
    from: 'unknown: "course not in the catalog",', to: 'unknown: "unknown course",' },
  { name: "M3 long Map heading again", file: "components/planner-board.tsx",
    from: '"Arrange semesters. Plan checks run as you go."', to: "`Arrange semesters. The planner checks ${PLAN_CHECK_LIST} as you go.`" },
  { name: "M4 Audit validity card says 'still open' again", file: "components/planner-board.tsx",
    from: "Some degree requirements are not met yet.", to: "Some degree requirements are still open." },
  { name: "M5 old Audit page description", file: "app/[universityId]/[programId]/planner/page.tsx",
    from: '"It runs plan checks and a degree audit."', to: "`The planner checks prerequisites and degree rules.`" },
];

let allCaught = true;
for (const m of mutations) {
  const original = readFileSync(m.file, "utf8");
  const count = original.split(m.from).length - 1;
  if (count !== 1) { console.log(`${m.name}: SETUP ERROR, found ${count} matches`); allCaught = false; continue; }
  try {
    writeFileSync(m.file, original.replace(m.from, m.to));
    const run = spawnSync("npx", ["tsx", "--test", "tests/planner-page.test.ts"], { encoding: "utf8" });
    const out = `${run.stdout}${run.stderr}`;
    const pick = (key) => (out.match(new RegExp(`^# ${key} (\\d+)`, "m")) ?? [])[1];
    const failed = [...out.matchAll(/^not ok \d+ - (.*)$/gm)].map((x) => x[1]);
    const caught = run.status !== 0 && Number(pick("fail")) > 0;
    if (!caught) allCaught = false;
    console.log(`${m.name}: exit ${run.status}, tests ${pick("tests")}, pass ${pick("pass")}, fail ${pick("fail")} -> ${caught ? "CAUGHT" : "MISSED"}`);
    for (const f of failed) console.log(`  failed: ${f}`);
  } finally {
    writeFileSync(m.file, original);
  }
}
const clean = spawnSync("git", ["diff", "--exit-code", "--stat", "--", "components", "lib", "app"], { encoding: "utf8" });
console.log(`restore check (git diff --exit-code on components lib app): exit ${clean.status}`);
console.log(allCaught && clean.status === 0 ? "RESULT: every mutation caught; source restored" : "RESULT: FAILED");
process.exit(allCaught && clean.status === 0 ? 0 : 1);
