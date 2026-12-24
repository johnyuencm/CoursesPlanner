// #242 mutants for tests/audit-decisions.test.ts. Each mutant is a wrong fix of docs/security/audit-decisions.md.
// Run from a CoursesPlanner checkout after npm ci: node docs/reviews/2026-12-23-issue242-mutants.mjs
// The script exports HEAD to one new temp folder and edits only that copy. It never writes to the checkout.
// It removes the temp folder when it exits, also on exit 1 and exit 2 (#328, UA333-3).
// Exit 0: the tests pass on "none" and fail on each mutant. Exit 1: a result is wrong. Exit 2: a mutation does not apply.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const DOC = "docs/security/audit-decisions.md";
const TEST = "tests/audit-decisions.test.ts";
const repo = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const tsx = path.join(repo, "node_modules", ".bin", "tsx");

// #328: step 4 changed in 22f43f4 (#325), and PR #333 made "Update this file" step 8. The old texts stopped the script with exit 2.
const build = "4. Run `rm -rf .cloudflare/output`, then `npm run build`, then the loop in [Evidence](#evidence). The build must exit 0. Each control count must be above 0. Each bundle count must be 0.\n";
const vinext = "5. Do the [vinext advisories](#vinext-advisories) check. The pass result is `{}`.\n";
const last = "8. Update this file";
// [name, [[old text, new text], ...]]. Each old text must be in the file exactly once when its edit applies.
const mutants = [
  ["none", []],
  ["accept gate before the build", [[build, ""], [last, build + last]]],
  ["accept gate before the vinext check", [[vinext, ""], [last, vinext + last]]],
  ["loop without a control count", [[`"$(grep -rlF -- "$s" "node_modules/$pkg" | wc -l)" `, ""], ["control %s | bundle", "bundle"]]],
  ["package name as a loop string", [["domutils|samplingrate", "domutils|domutils"]]],
  ["status in the owner items", [["Confirm or reject the `css-what`, `domutils` and `parse5` rows", "Confirm the `css-what` acceptance. Confirm or reject the `domutils` and `parse5` rows"]]],
  // Fix round of PR #323: the mutants of review items TL323-2 and TL323-6.
  ["loop line removed, row still No", [["domutils|samplingrate\n", ""]]],
  ["output with control 0 and bundle 3", [["domutils | samplingrate | control 4 | bundle 0", "domutils | samplingrate | control 0 | bundle 3"]]],
  ["B= is dist/server", [["B=.cloudflare/output/v1/workers/default/bundle", "B=dist/server"]]],
  ["accept gate cites only step 1", [["Accept the finding only when step 4 and step 5 pass.", "Accept the finding only when step 1 passes."]]],
];

const dir = mkdtempSync(path.join(tmpdir(), "issue242-mutants-"));
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
execFileSync("tar", ["-x", "-C", dir], { input: execFileSync("git", ["archive", "--format=tar", "HEAD", DOC, TEST], { cwd: repo }) });
const original = readFileSync(path.join(dir, DOC), "utf8");
const head = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
console.log(`# HEAD ${head}, copy in ${dir}, node ${process.version}`);

let wrong = 0;
for (const [name, edits] of mutants) {
  let text = original;
  for (const [from, to] of edits) {
    const count = text.split(from).length - 1;
    if (count !== 1) {
      console.log(`${name}: mutation not applied: ${JSON.stringify(from)} is in the file ${count} times, not 1`);
      process.exit(2);
    }
    text = text.replace(from, () => to);
  }
  writeFileSync(path.join(dir, DOC), text);
  const run = spawnSync(tsx, ["--test", TEST], { cwd: dir, encoding: "utf8" });
  const want = name === "none" ? 0 : 1;
  const ok = run.status === want;
  if (!ok) wrong++;
  console.log(`${name.padEnd(36)} RESULT: ${ok ? "PASS" : "FAIL"} (want test exit ${want}; test exit=${run.status})`);
  for (const line of `${run.stdout}`.split("\n").filter((l) => /^not ok \d+ - /.test(l))) console.log(`  ${line}`);
}
process.exit(wrong === 0 ? 0 : 1);
