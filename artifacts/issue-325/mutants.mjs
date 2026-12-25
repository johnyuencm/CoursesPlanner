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
  ["step 7: close before the merge", [["answer, ask in the pull request body to close the owner issue after the merge. Keep the label `ready-for-human` on the owner issue until then, so that a pull-tickets run does not take it.\n   - The merge routine closes the owner issue only after the pull request that applies the answers merges to `master`. Its close comment links the merged change ([Issue states](#issue-states)).", "answer and this file shows it, remove the label `ready-for-human` from the owner issue. Then close the owner issue with a comment that links the change."]]],
  ["owner steps: close before the merge", [["the merge routine closes the owner issue only after the pull request that applies the answers merges. Its close comment links the merged change. The label `ready-for-human` stays until then (", "the agent removes the label `ready-for-human` and closes #324 ("]]],
  // #328, N2: the old edits of the #321 body, which left "Start now, or earlier at the next bump ...".
  ["owner steps: Start now in the sentence", [['replace the whole sentence that starts with "Start on 2027-01-23" with "Start now." A comment', 'change "Start on 2027-01-23" to "Start now", or to the date of today. A comment']]],
  ["owner step 4: Start now in the sentence", [['body. Also replace the whole sentence that starts with "Start on 2027-01-23" with "Start now." The next', 'body, and change "Start on 2027-01-23" to "Start now". The next']]],
  // #328 fix round 1, RCA 2026-12-24: the Issue states table. Each state needs an exit, and each row a listed actor.
  ["issue states: Stopped has no exit", [["| Stopped | The owner writes a fix or a decision on the stop issue. | Owner | Replace the label `ready-for-human` with `ready-for-agent` on the recheck issue. Keep the stop issue open until a recheck passes. | Waiting |\n", ""]]],
  ["issue states: a row with no actor", [["| Merge routine | Merge the pull request to `master`. |", "|  | Merge the pull request to `master`. |"]]],
  ["issue states: Merged loops to Merged", [["each owner item has an answer. | Waiting |", "each owner item has an answer. | Merged |"]]],
  ["issue states: no stop path", [["| Stopped | The owner writes a fix or a decision on the stop issue. | Owner | Replace the label `ready-for-human` with `ready-for-agent` on the recheck issue. Keep the stop issue open until a recheck passes. | Waiting |\n", ""], ["your answers. | Stopped |", "your answers. | Waiting |"]]],
  // #328 fix round 1, L1 of the TL+PM review: tests 14 and 15 must also reject the old wording, not only find the new one.
  ["step 7: a second close bullet (M-A)", [["\n8. Update this file", "\n   - When this file shows the answers, close the owner issue with a comment that links the change.\n8. Update this file"]]],
  ["owner steps: old start, new line (M-D)", [['with "Start now." A comment on #321 does not start it.\n', 'with "Start now." A comment on #321 does not start it.\n   - Or change "Start on 2027-01-23" to Start now.\n']]],
  ["owner steps: old start, same line", [['with "Start now." A comment on #321', 'with "Start now." Or change "Start on 2027-01-23" to "Start now". A comment on #321']]],
  ["owner steps: or the date of today", [['with "Start now." A comment on #321', 'with "Start now.", or with the date of today. A comment on #321']]],
  // RCA 2026-12-24: the merge of PR #329 closed #324 from a close phrase that the record text suggested.
  ["record: a closing keyword phrase", [["tracks the open owner items.", "tracks the open owner items. The pull request that applies the answers closes #324."]]],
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
