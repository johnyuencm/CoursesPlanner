// Mutation check for #336: put in a wrong fix (or the old bug), run the tests, and restore the file.
// Run from the repository root: node artifacts/issue-336/mutation.cjs [dev server URL]
// Without a URL it runs the unit test file (tests/set-target-focus.test.ts) for each mutation.
// With the URL of a running dev server (npx vite dev --port 8893 --host 127.0.0.1 --strictPort), it also runs the live walk
// (artifacts/issue-336/live-walk.cjs) for each mutation. The dev server serves the changed file after a short wait.
// The dev server logs a React warning for the duplicate course in the fixture (two CS 2100 cards with the same key).
// A production build does not log it. So the live part counts only the FAIL lines that are not "no page errors".
const { readFileSync, writeFileSync } = require("node:fs");
const { spawnSync } = require("node:child_process");

const FILE = "components/planner-board.tsx";
const mutations = [
  { name: "M1 the old bug: the press focuses the whole rail again", edits: [
    ['onClick={showPlanIssues}', 'onClick={() => document.getElementById("plan-issue-rail")?.focus()}'],
    ['<aside className="audit-panel" id="plan-issue-rail">', '<aside className="audit-panel" id="plan-issue-rail" tabIndex={-1}>'],
  ] },
  { name: 'M2 the fix idea of the issue: block "start"', edits: [['heading?.scrollIntoView({ block: "center" });', 'heading?.scrollIntoView({ block: "start" });']] },
  { name: "M3 a plain focus() on the heading, with the browser's own focus scroll", edits: [['heading?.focus({ preventScroll: true });\n  heading?.scrollIntoView({ block: "center" });', "heading?.focus();"]] },
];
const live = process.argv[2];
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

let allCaught = true;
const original = readFileSync(FILE, "utf8");
try {
  for (const m of mutations) {
    let changed = original;
    const counts = m.edits.map(([from]) => changed.split(from).length - 1);
    if (counts.some((count) => count !== 1)) { console.log(`${m.name}: SETUP ERROR, matches ${counts.join(",")}`); allCaught = false; continue; }
    for (const [from, to] of m.edits) changed = changed.replace(from, to);
    writeFileSync(FILE, changed);
    const run = spawnSync("npx", ["tsx", "--test", "tests/set-target-focus.test.ts"], { encoding: "utf8" });
    const out = `${run.stdout}${run.stderr}`;
    const pick = (key) => (out.match(new RegExp(`^# ${key} (\\d+)`, "m")) ?? [])[1];
    const failed = [...out.matchAll(/^not ok \d+ - (.*)$/gm)].map((x) => x[1]);
    const caught = run.status !== 0 && Number(pick("fail")) > 0;
    if (!caught) allCaught = false;
    console.log(`${m.name}: unit exit ${run.status}, tests ${pick("tests")}, pass ${pick("pass")}, fail ${pick("fail")} -> ${caught ? "CAUGHT" : "MISSED"}`);
    for (const f of failed) console.log(`  failed: ${f}`);
    const first = out.match(/^\s+error: '(.*)'$/m);
    if (first) console.log(`  first error: ${first[1]}`);
    if (live) {
      sleep(4000);
      const walk = spawnSync("node", ["artifacts/issue-336/live-walk.cjs", live], { encoding: "utf8", env: process.env });
      const lines = `${walk.stdout}${walk.stderr}`.split("\n");
      const fails = lines.filter((line) => line.startsWith("FAIL") && !line.includes("no page errors"));
      const liveCaught = walk.status === 1 && fails.length > 0;
      if (!liveCaught) allCaught = false;
      console.log(`  live walk: exit ${walk.status}, ${fails.length} FAIL lines (not counting "no page errors") -> ${liveCaught ? "CAUGHT" : "MISSED"}`);
      for (const line of fails.slice(0, 4)) console.log(`    ${line}`);
    }
  }
} finally {
  writeFileSync(FILE, original);
}
const clean = spawnSync("git", ["diff", "--exit-code", "--stat", "--", "components"], { encoding: "utf8" });
console.log(`restore check (git diff --exit-code on components): exit ${clean.status}`);
console.log(allCaught && clean.status === 0 ? "RESULT: every mutation caught; source restored" : "RESULT: FAILED");
process.exit(allCaught && clean.status === 0 ? 0 : 1);
