// Mutation check for #73: put in the old bug or a wrong fix, run the tests, and restore the file.
// Run from the repository root: node artifacts/issue-73/mutation.cjs
// Each mutation changes one source file and runs the test files that must catch it.
const { readFileSync, writeFileSync } = require("node:fs");
const { spawnSync } = require("node:child_process");

const DEFAULT_KEY = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const mutations = [
  { name: "M1 the old bug: every program gets the paths of MSCS Seattle", file: "lib/pathways.ts",
    tests: ["tests/program-pathways.test.ts", "tests/pathways-page.test.ts"],
    edits: [["return Object.hasOwn(PATHWAYS, catalogKey) ? PATHWAYS[catalogKey]! : NONE;", "return mscsSeattle;"]] },
  { name: "M2 a wrong fix: a saved career target is restored with no check", file: "components/app-provider.tsx",
    tests: ["tests/program-pathways.test.ts"],
    edits: [["if (saved && programPathways(key).some((pathway) => pathway.id === saved)) setCareerTargetIdState(saved);", "if (saved) setCareerTargetIdState(saved);"]] },
  { name: "M3 a wrong fix: the course card keeps its Required by row in a program with no paths", file: "components/course-card.tsx",
    tests: ["tests/program-pathways.test.ts"],
    edits: [["onViewGraph={focusExplore} paths={pathways.length > 0} />", "onViewGraph={focusExplore} />"]] },
  { name: "M4 a wrong fix: the map keeps its Pathway relevance row in a program with no paths", file: "components/course-graph.tsx",
    tests: ["tests/explore-loaded-status.test.ts"],
    edits: [["{pathways.length > 0 && <div>\n            <dt>Pathway relevance</dt>", "{<div>\n            <dt>Pathway relevance</dt>"]] },
  { name: "M5 a wrong fix: every program lists the path pages of MSCS Seattle", file: "lib/course-pages.ts",
    tests: ["tests/program-pathways.test.ts"],
    edits: [["...programPathways(catalogKey).map(", `...programPathways("${DEFAULT_KEY}").map(`]] },
  { name: "M6 a wrong fix: the sitemap keeps Paths for a program with no paths", file: "app/sitemap.ts",
    tests: ["tests/program-pathways.test.ts"],
    edits: [["const paths = programPathways(key).length > 0;", "const paths = true;"]] },
];

let allCaught = true;
for (const m of mutations) {
  const original = readFileSync(m.file, "utf8");
  try {
    let changed = original;
    const counts = m.edits.map(([from]) => changed.split(from).length - 1);
    if (counts.some((count) => count !== 1)) { console.log(`${m.name}: SETUP ERROR, matches ${counts.join(",")}`); allCaught = false; continue; }
    for (const [from, to] of m.edits) changed = changed.replace(from, to);
    writeFileSync(m.file, changed);
    const run = spawnSync("npx", ["tsx", "--test", ...m.tests], { encoding: "utf8" });
    const out = `${run.stdout}${run.stderr}`;
    const pick = (key) => (out.match(new RegExp(`^# ${key} (\\d+)`, "m")) ?? [])[1];
    const failed = [...out.matchAll(/^not ok \d+ - (.*)$/gm)].map((x) => x[1]);
    const caught = run.status !== 0 && Number(pick("fail")) > 0;
    if (!caught) allCaught = false;
    console.log(`${m.name} (${m.file}): exit ${run.status}, tests ${pick("tests")}, pass ${pick("pass")}, fail ${pick("fail")} -> ${caught ? "CAUGHT" : "MISSED"}`);
    for (const f of failed) console.log(`  failed: ${f}`);
    const first = out.match(/^\s+error: ['|]-?\s*(.*)$/m);
    if (first) console.log(`  first error: ${first[1]}`);
  } finally {
    writeFileSync(m.file, original);
  }
}
const clean = spawnSync("git", ["diff", "--exit-code", "--stat", "--", "lib", "components", "app"], { encoding: "utf8" });
console.log(`restore check (git diff --exit-code on lib, components, app): exit ${clean.status}`);
console.log(allCaught && clean.status === 0 ? "RESULT: every mutation caught; source restored" : "RESULT: FAILED");
process.exit(allCaught && clean.status === 0 ? 0 : 1);
