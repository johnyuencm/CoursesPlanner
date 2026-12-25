// #325 (review item UA323-1 of PR #323): mutants for tests/audit-decisions.test.ts. Each mutant is a wrong record.
// Same method as docs/reviews/2026-12-23-issue242-mutants.mjs. Run from a CoursesPlanner checkout after npm ci:
//   node artifacts/issue-325/mutants.mjs
// The script exports HEAD to one new temp folder and edits only that copy. It never writes to the checkout.
// It removes the temp folder when it exits, also on exit 1 and exit 2 (#328, UA333-3).
// A right record (want 0) is a record that the tests must pass, for example after an edit that keeps each rule (#328).
// Exit 0: the tests pass on "none" and on each right record, and fail on each mutant. Exit 1: a result is wrong.
// Exit 2: a mutation does not apply.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const DOC = "docs/security/audit-decisions.md";
const TEST = "tests/audit-decisions.test.ts";
const repo = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const tsx = path.join(repo, "node_modules", ".bin", "tsx");

const accept = "Accepted by an agent on 2026-12-23 as local operator tools only. Owner to confirm. See [Why `domutils` and `parse5` stay](#why-domutils-and-parse5-stay). | ";
// #321: rows and actions of the Issue states table that more than one mutant uses.
const early = 'replace the whole sentence that starts with "Start on YYYY-MM-DD" with "Start now." A comment does not start the recheck.';
const toHuman = "Replace the label `ready-for-agent` with `ready-for-human` on the recheck issue. ";
const stopped = '| Stopped | The owner writes a fix or a decision on the stop issue, or on the recheck issue after a closed pull request. | Owner | Replace the label `ready-for-human` with `ready-for-agent` on the recheck issue. If its body gives a later start date, replace the whole sentence that starts with "Start on YYYY-MM-DD" with "Start now." Keep the stop issue open until a recheck passes. | Waiting |\n';
const closed = "Close each issue that the recheck opened, for example the new recheck issue. | Stopped |";
const ownerLine = 'The agent writes the answer about the rule "local operator tools only" in the **Owner decision** line.\n';
// [name, [[old text, new text], ...], want]. Each old text must be in the file exactly once when its edit applies.
// want is the test exit: 1 (the default) for a mutant, 0 for "none" and a right record.
const mutants = [
  ["none", [], 0],
  // UA323-1, first wrong record: the domutils row still names htmlparser2 in its chain.
  ["htmlparser2 out of the loop and output", [["htmlparser2|.write() after done!\n", ""], ["htmlparser2 | .write() after done! | control 3 | bundle 0\n", ""]]],
  // UA323-1, second wrong record: "Yes" for the Worker bundle next to "Accepted by an agent".
  ["domutils and parse5 rows say Yes", [[`| 3.2.2 | ${accept}No |`, `| 3.2.2 | ${accept}Yes |`], [`| 7.3.0 | ${accept}No |`, `| 7.3.0 | ${accept}Yes |`]]],
  // Each Evidence bullet "The loop has no line for ..." names other packages after its first sentence. Those stay guarded.
  ["satori out of the loop and output", [["satori|Class component is not supported.\n", ""], ["satori | Class component is not supported. | control 8 | bundle 0\n", ""]]],
  ["css-select out of the loop and output", [["css-select|Pseudo-elements are not supported by css-select\n", ""], ["css-select | Pseudo-elements are not supported by css-select | control 2 | bundle 0\n", ""]]],
  // #325 review, item L1: test 7 matched only "Accepted" with a capital A.
  ["domutils row: lower-case accepted, Yes", [[`| 3.2.2 | ${accept}No |`, `| 3.2.2 | ${accept.replace("Accepted", "accepted")}Yes |`]]],
  // #325 review, item L2: a free line outside Evidence freed a package. This one is in a "Why" section of Decisions.
  ["htmlparser2 freed outside Evidence", [["htmlparser2|.write() after done!\n", ""], ["htmlparser2 | .write() after done! | control 3 | bundle 0\n", ""], ["- GHSA-67qx-9g9r-35qr is about", "- The loop has no line for `htmlparser2`. It only loads `domutils`.\n- GHSA-67qx-9g9r-35qr is about"]]],
  // PR #333 review, item TP333-1: the bundle guard must print STOP for a missing or empty folder, and only then.
  ["bundle guard: test -n to test -z", [['test -n "$(ls -A', 'test -z "$(ls -A']]],
  ["bundle guard: || to &&", [['|| { echo "STOP', '&& { echo "STOP']]],
  ["bundle guard: always STOP", [['|| { echo "STOP', '; { echo "STOP']]],
  // #328, UA333-1: after STOP the loop must not print counts, and the STOP line must name a recovery step.
  ["bundle guard: loop runs after STOP", [["; false; } &&\n", "; }\n"]]],
  ["bundle guard: STOP with no recovery step", [[" Check that npm run build exited 0. If it did, look for the bundle in .cloudflare/output. Recheck step 4 gives the fix.", ""]]],
  // #321, notes 3 and 5: the STOP line and step 6 must allow the same retry, and step 4 must give the fix for a new bundle folder.
  ["bundle guard: STOP with no retry", [[" If the cause is local, fix it and do Recheck step 4 again, one time only. Else stop at Recheck step 6.", " Stop at Recheck step 6."]]],
  ["step 6: no retry", [[" If the cause is local, first fix it and do the failed step again, one time only.", ""]]],
  ["step 4: a new bundle folder has no fix", [[" The fix: write the new folder in `B=`, in the **Scope** line and in [How it works](../deploy.md#how-it-works).", ""]]],
  // PR #333 review, item TP333-2: the clauses of the CR329-1 and CR329-2 fixes.
  // #328: step 8 now has the same clause. This old text starts in step 7, so it is in the file once.
  ["step 7: no skip after a stop", [["no finding is left. Skip this step when step 6 stopped the recheck.", "no finding is left."]]],
  ["step 7: no \"also when no finding\"", [[", also when no finding is left", ""]]],
  ["reject: no \"must not still say\"", [[' The row must not still say "Accepted by an agent".', ""]]],
  // #328, TP333-3: a stop in step 6 skips steps 7 and 8, and each of them says so.
  ["step 8: no skip after a stop", [["recheck date. Skip this step when step 6 stopped the recheck.", "recheck date."]]],
  ["step 6: a stop skips only step 7", [["A stop skips steps 7 and 8.", "A stop skips step 7."]]],
  // #328, N1 and TP333-4: the old close bullets, which let an agent close the owner issue before the merge.
  ["step 7: close before the merge", [["   - Do not close the owner issue in this step ([Issue states](#issue-states), row Merged).", "   - When each item has an answer and this file shows it, remove the label `ready-for-human` from the owner issue. Then close the owner issue with a comment that links the change."]]],
  ["owner steps: close before the merge", [[ownerLine, `${ownerLine}   - When each item has an answer, the agent closes the owner issue with a comment.\n`]]],
  // #328, N2: the old edits of the recheck issue body, which left "Start now, or earlier at the next bump ...".
  ["early start: Start now in the sentence", [[early, 'change "Start on YYYY-MM-DD" to "Start now", or to the date of today. A comment does not start the recheck.']]],
  ["owner step 4: Start now in the sentence", [["Then start the recheck early (step 5).", 'Also change "Start on 2027-01-23" to "Start now".']]],
  // #328 fix round 1, RCA 2026-12-24: the Issue states table. Each state needs an exit, and each row a listed actor.
  ["issue states: Stopped has no exit", [[stopped, ""]]],
  ["issue states: a row with no actor", [["| Merge routine | Merge the pull request to `master`. |", "|  | Merge the pull request to `master`. |"]]],
  ["issue states: Merged loops to Merged", [["line has no item left. | Waiting |", "line has no item left. | Merged |"]]],
  ["issue states: no stop path", [[stopped, ""], ["your answers. | Stopped |", "your answers. | Waiting |"], [closed, closed.replace("Stopped", "Waiting")]]],
  // #328 fix round 1, L1 of the TL+PM review: tests 14 and 15 must also reject the old wording, not only find the new one.
  ["step 7: a second close bullet (M-A)", [["\n8. Update this file", "\n   - When this file shows the answers, close the owner issue with a comment that links the change.\n8. Update this file"]]],
  ["owner steps: old start, new line (M-D)", [[ownerLine, `${ownerLine}   - Or change "Start on 2027-01-23" to Start now.\n`]]],
  ["early start: old start, same line", [[early, early.replace("A comment", 'Or change "Start on 2027-01-23" to "Start now". A comment')]]],
  ["early start: or the date of today", [[early, early.replace('"Start now." A comment', '"Start now.", or with the date of today. A comment')]]],
  // RCA 2026-12-24: the merge of PR #329 closed #324 from a close phrase that the record text suggested.
  ["record: a closing keyword phrase", [["and what each answer starts.", "and what each answer starts. The pull request that applies the answers closes #324."]]],
  // #321, notes 1 and 4 to 9 of the #328 review, and TPC357-1 to TPC357-3 of the PR #357 review.
  ["note 1: a close keyword is allowed", [[" Do not put a close keyword before the number of the owner issue: GitHub then closes it at the merge with no comment.", ""]]],
  ["note 1: the pass row closes the owner issue", [["In its body, ask in words for the actions of the Merged row, with the issue numbers.", "Close the owner issue."]]],
  ["note 4: no claim", [["Assign the recheck issue to the run. ", ""]]],
  ["note 4: no pull request link", [["Write a comment that links the pull request on the recheck issue and on the owner issue.", "Write a comment that links the pull request on the owner issue."]]],
  ["note 6: no row for requested changes", [["| Answers PR open | The review asks for changes. | Recheck agent | No issue action. Fix the pull request on its branch. | Answers PR open |\n", ""]]],
  ["note 7: a closed pull request goes to Waiting", [[`${toHuman}Close each issue`, "Close each issue"], [closed, closed.replace("Stopped", "Waiting")]]],
  ["note 7: a closed pull request keeps the label", [[`${toHuman}Close each issue`, "Close each issue"]]],
  ["TPC357-1: Set the label, not Replace", [[`${toHuman}Close each issue`, "Set the label `ready-for-human` on the recheck issue. Close each issue"]]],
  ["note 8: no new owner issue", [[" If no owner issue is open, open a new one for these items with the label `ready-for-human`, and link it in this file.", ""]]],
  ["note 8: the owner issue closes with open items", [["Close the owner issue only when the **Open owner items** line has no item left.", "Close the owner issue."]]],
  ["note 9: a stop keeps the label", [[`${toHuman}Write a comment that links the stop issue`, "Write a comment that links the stop issue"]]],
  ["TPC357-3: a later start date after a stop", [[' If its body gives a later start date, replace the whole sentence that starts with "Start on YYYY-MM-DD" with "Start now." Keep', " Keep"]]],
  ["owner steps: a copy of the label change", [[ownerLine, `${ownerLine}   - After a stop, replace the label \`ready-for-human\` with \`ready-for-agent\` on the recheck issue.\n`]]],
  ["owner steps: no pointer to the owner rows", [["The rows with the actor Owner in [Issue states](#issue-states) give the other owner actions:", "The other owner actions:"]]],
  ["an issue number outside the top of the file", [["Read the owner answers on the owner issue, also", "Read the owner answers on the owner issue ([#324](https://github.com/johnyuencm/CoursesPlanner/issues/324)), also"]]],
  // #328, N3: a "## " shell comment in an Evidence code block is not a heading. A right record: the tests must pass.
  ["Evidence: \"## \" comment in the bash block", [["```bash\nnpm ci\n", "```bash\n## Install, audit and build\nnpm ci\n"]], 0],
];

const dir = mkdtempSync(path.join(tmpdir(), "issue325-mutants-"));
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
execFileSync("tar", ["-x", "-C", dir], { input: execFileSync("git", ["archive", "--format=tar", "HEAD", DOC, TEST], { cwd: repo }) });
const original = readFileSync(path.join(dir, DOC), "utf8");
const head = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
console.log(`# HEAD ${head}, copy in a new temp folder, node ${process.version}`);

let wrong = 0;
for (const [name, edits, want = 1] of mutants) {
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
  const run = spawnSync(tsx, ["--test", "--test-reporter=tap", TEST], { cwd: dir, encoding: "utf8" });
  const ok = run.status === want;
  if (!ok) wrong++;
  console.log(`${name.padEnd(40)} RESULT: ${ok ? "PASS" : "FAIL"} (want test exit ${want}; test exit=${run.status})`);
  // Print each failed test and its assertion message, so the log shows why it failed.
  const lines = `${run.stdout}`.split("\n");
  lines.forEach((line, i) => {
    if (/^not ok \d+ - /.test(line)) console.log(`  ${line}`);
    const error = /^ {2}error: (.*)$/.exec(line);
    if (error) console.log(`    error: ${/^[|>]-?$/.test(error[1]) ? lines[i + 1].trim() : error[1]}`);
  });
}
process.exit(wrong === 0 ? 0 : 1);
