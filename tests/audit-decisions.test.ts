// The recheck procedure of docs/security/audit-decisions.md (#242). The fix review of harness#262 found an accept gate
// that used the result of a later step (docs/reviews/2026-12-15-issue262-fix-review.md). These tests keep the order.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

const doc = readFileSync(path.join(process.cwd(), "docs", "security", "audit-decisions.md"), "utf8");

/**
 * The text of one section, without its heading. Level 2 is a "## " section, level 3 a "### " section.
 * A line in a fenced code block is not a heading, for example a "## " shell comment (#328, N3).
 */
function section(heading: string, level = 2, text = doc): string {
  const mark = `${"#".repeat(level)} ${heading}`;
  const lines = text.split("\n");
  let start = -1;
  let fenced = false;
  for (const [i, line] of lines.entries()) {
    // shortcut: a fence is a line that starts with ```, the only form in this record; add ~~~ if the record uses it.
    if (line.startsWith("```")) fenced = !fenced;
    else if (fenced) continue;
    else if (start === -1 && line === mark) start = i + 1;
    // The next heading of level 2 up to this level ends the section.
    else if (start !== -1 && new RegExp(`^#{2,${level}} `).test(line)) return lines.slice(start, i).join("\n");
  }
  assert.notEqual(start, -1, `no "${mark}" section`);
  return lines.slice(start).join("\n");
}

/** The top-level steps of the first numbered list in a text. A step keeps its indented lines. */
function steps(text: string): string[] {
  const list: string[] = [];
  for (const line of text.split("\n")) {
    if (/^\d+\. /.test(line)) list.push(line);
    else if (list.length > 0 && /^\s+\S/.test(line)) list[list.length - 1] += `\n${line}`;
    else if (list.length > 0 && line.trim() !== "") break;
  }
  return list;
}

/** The lines of the Worker bundle loop in Evidence, each split at "|". */
function loopLines(): string[][] {
  const loop = /<<'EOF'\n([\s\S]*?)\nEOF\n/.exec(doc);
  assert.ok(loop, "no Worker bundle loop with a here-document");
  return loop[1].split("\n").map((line) => line.split("|"));
}

/** The names in backticks in a text, in order. */
function names(text: string): string[] {
  return [...text.matchAll(/`([^`]+)`/g)].map(([, name]) => name);
}

/** The cells of each package row of the Decisions table. */
function decisionRows(): string[][] {
  const rows = section("Decisions").split("\n").filter((line) => line.startsWith("| `"));
  assert.ok(rows.length > 0, "no rows in the Decisions table");
  return rows.map((row) => row.split("|").slice(1, -1).map((cell) => cell.trim()));
}

/** The rows of the Issue states table, with the header first: state, event, actor, issue action, next state. */
function stateRows(): string[][] {
  const table = section("Issue states").split("\n").filter((line) => line.startsWith("|") && !line.startsWith("|---"));
  return table.map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));
}

test("the recheck runs the build, the bundle loop and the vinext check before the accept gate (#242)", () => {
  const list = steps(section("Recheck"));
  const first = (pattern: RegExp) => list.findIndex((step) => pattern.test(step));
  const order = { build: first(/`npm run build`/), loop: first(/control count/), vinext: first(/\(#vinext-advisories\)/), accept: first(/\bAccept\b/) };
  for (const [name, index] of Object.entries(order)) assert.notEqual(index, -1, `no recheck step for ${name}`);
  const { build, loop, vinext, accept } = order;
  assert.ok(build < accept && loop < accept && vinext < accept, `steps: build ${build + 1}, loop ${loop + 1}, vinext ${vinext + 1}, accept ${accept + 1}`);
  // The gate must also cite those steps, and only steps before it (PR #323 review, item TL323-6).
  const gate = /[^.\n]*\bAccept\b[^.\n]*\./.exec(list[accept])?.[0].trim() ?? "";
  const cited = new Set((gate.match(/\d+/g) ?? []).map(Number));
  for (const step of [build, loop, vinext]) assert.ok(cited.has(step + 1), `the accept gate "${gate}" does not cite step ${step + 1}`);
  for (const step of cited) assert.ok(step <= accept, `the accept gate "${gate}" cites step ${step}, which does not come before it`);
  assert.match(list[list.length - 1], /next recheck date/, "the last step updates this file");
});

test("each line of the Worker bundle loop has a string from the package code and a control count (#242)", () => {
  const lines = loopLines();
  assert.ok(doc.includes(`grep -rlF -- "$s" "node_modules/$pkg"`), "the loop counts each string in node_modules/<package> (the control)");
  const packages = new Set(lines.map(([pkg]) => pkg));
  for (const [pkg, text, ...rest] of lines) {
    assert.ok(pkg && text && rest.length === 0, `"${[pkg, text, ...rest].join("|")}" is not "package|string"`);
    // A bundle often has no package names, so a zero count for a name is weak proof (harness#262 fix review, item 4).
    assert.ok(!packages.has(text), `${pkg}: "${text}" is a package name; use a string from the package code`);
  }
});

test("the open owner items link to the Decisions table and do not repeat a status (#242)", () => {
  // Line 8 said "open owner item" and line 20 said "Accepted" for one advisory (harness#262 fix review, item 1).
  const items = doc.split("\n").find((line) => line.startsWith("- **Open owner items:**"));
  assert.ok(items, "no open owner items line");
  assert.match(items, /\(#decisions\)/, "the owner items link to the Decisions table");
  assert.doesNotMatch(items, /\b(accept\w*|fixed|upgraded)\b/i, "the status of an advisory is only in the Decisions table");
});

test("each package of a Decisions row that says No has a line in the bundle loop, or Evidence says why it has none (#242, #325)", () => {
  // The first 3 tests passed when a loop line went and its row still said "No" (PR #323 review, item TL323-2).
  const looped = new Set(loopLines().map(([pkg]) => pkg));
  // This test passed when the htmlparser2 line went and the domutils row still named it (PR #323 review, item UA323-1).
  // Only the first sentence of an Evidence bullet "The loop has no line for ..." frees a chain package from the loop.
  // A bullet outside Evidence also freed a package (#325 review, item L2).
  const freed = new Set(section("Evidence", 3).split("\n").filter((line) => line.startsWith("- The loop has no line for ")).flatMap((line) => names(line.split(". ")[0])));
  for (const cells of decisionRows()) {
    if (!/^No\b/.test(cells[cells.length - 1])) continue;
    const [pkg, ...chain] = names(cells[0]);
    assert.ok(looped.has(pkg), `the ${pkg} row says "No", but the loop has no line for ${pkg}`);
    // The message gives the form of the bullet, so an editor does not have to read this test (#325 review, item UA325-4).
    for (const dep of chain) assert.ok(looped.has(dep) || freed.has(dep), `the ${pkg} row names ${dep}, but the loop has no line for ${dep}. Add a loop line for ${dep}, or an Evidence bullet that starts with "- The loop has no line for \`${dep}\`"`);
  }
});

test("the recorded loop output has the loop lines, each with control above 0 and bundle 0 (#242)", () => {
  // The first 3 tests passed with "control 0 | bundle 3" next to an accepted row (PR #323 review, item TL323-2).
  const output = /\nEOF\n```\n[\s\S]*?\n```text\n([\s\S]*?)\n```\n/.exec(doc);
  assert.ok(output, "no text block with the loop output after the loop");
  const rows = output[1].split("\n").map((line) => {
    const row = /^(\S+) \| (.+) \| control (\d+) \| bundle (\d+)$/.exec(line);
    assert.ok(row, `"${line}" is not "package | string | control N | bundle N"`);
    return row;
  });
  assert.deepEqual(rows.map(([, pkg, text]) => [pkg, text]), loopLines(), "the output has the loop lines, in the same order");
  for (const [, pkg, , control, bundle] of rows) {
    assert.ok(Number(control) > 0, `${pkg}: control ${control}, so the string is not in node_modules/${pkg}`);
    assert.equal(Number(bundle), 0, `${pkg}: the Worker bundle has the string in ${bundle} files`);
  }
});

test("the loop greps the Worker bundle that the Scope line names (#242)", () => {
  // With B=dist/server the loop always gives bundle 0 (PR #323 review, item TL323-6).
  const scope = /^- \*\*Scope:\*\*.*Worker bundle, `([^`]+)`/m.exec(doc);
  const bundle = /^B=(\S+)$/m.exec(doc);
  assert.ok(scope, "the Scope line does not name the Worker bundle path");
  assert.ok(bundle, "the loop has no B= line");
  assert.equal(bundle[1], scope[1], "B= is the Worker bundle path of the Scope line");
});

test("each Decisions row that accepts a finding says No for the Worker bundle (#325)", () => {
  // Recheck step 6 accepts a finding only when its bundle count is 0. The tests passed with "Yes" next to
  // "Accepted by an agent" in the domutils and parse5 rows (PR #323 review, item UA323-1).
  // They also passed with a lower-case "accepted" next to "Yes" (#325 review, item L1).
  for (const cells of decisionRows()) {
    const [decision, bundle] = cells.slice(-2);
    if (/\baccepted\b/i.test(decision)) assert.match(bundle, /^No\b/, `the ${names(cells[0])[0]} row says "Accepted", but "${bundle}" for the Worker bundle`);
  }
});

test("the bundle loop prints STOP only when the Worker bundle folder is missing or empty, and then no counts (review 2026-12-24 0131, CR323-4; #328, UA333-1)", () => {
  // grep on a missing folder writes to stderr and counts 0, so each line said "bundle 0" and step 4 passed.
  const block = /^B=\S+\n(.+\nwhile [\s\S]*?\nEOF)\n/m.exec(doc);
  assert.ok(block, "no guard line between B= and the loop, or no loop that ends at EOF");
  // Run the guard and the loop in bash. A check of its words passed with "test -z", which is silent on a missing folder (PR #333 review, TP333-1).
  // After a STOP line, 13 "bundle 0" lines with no error looked like a pass (PR #333 review, UA333-1).
  const script = block[1];
  const list = steps(section("Recheck"));
  const loop = list.findIndex((step) => /control count/.test(step));
  assert.notEqual(loop, -1, 'no Recheck step says "control count". Step 4 must say "Each control count must be above 0."');
  const accept = list.findIndex((step) => /\bAccept\b/.test(step));
  // The STOP line named docs/deploy.md but gave no fix, and no test checked its retry (#328 review, item UA328-6; #321, notes 3 and 5).
  const stopLine = [
    "Check that npm run build exited 0. If it did, look for the bundle in .cloudflare/output.",
    `Recheck step ${loop + 1} gives the fix.`,
    `If the cause is local, fix it and do Recheck step ${loop + 1} again, one time only. Else stop at Recheck step ${accept + 1}.`,
  ].join(" ");
  const root = mkdtempSync(path.join(tmpdir(), "bundle-guard-"));
  try {
    mkdirSync(path.join(root, "empty"));
    mkdirSync(path.join(root, "full"));
    writeFileSync(path.join(root, "full", "index.js"), "");
    for (const [folder, stop] of Object.entries({ missing: true, empty: true, full: false })) {
      const run = spawnSync("bash", ["-c", script], { cwd: root, env: { ...process.env, B: path.join(root, folder) }, encoding: "utf8" });
      assert.equal(run.error, undefined, "bash did not start");
      assert.equal(run.stdout.includes("STOP"), stop, `for a ${folder} bundle folder the guard must${stop ? "" : " not"} print STOP. It printed "${run.stdout.trim()}"`);
      const counts = run.stdout.split("\n").filter((line) => / \| bundle \d+$/.test(line)).length;
      assert.equal(counts, stop ? 0 : loopLines().length, `for a ${folder} bundle folder the loop must print ${stop ? "no count line" : "a count line for each package"}`);
      if (stop) assert.ok(run.stdout.includes(stopLine), `the STOP line must say "${stopLine}" It says "${run.stdout.trim()}"`);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  assert.match(list[loop], /STOP/, 'the step with "control count" must say what a STOP line means: "A `STOP` line means that the build wrote no Worker bundle at `$B`."');
  for (const place of ["`B=`", "**Scope**", "(../deploy.md#how-it-works)"]) assert.ok(list[loop].includes(place), `the step with "control count" must give the fix for a new bundle folder: write the folder in ${place}`);
  assert.match(list[accept], /If the cause is local, first fix it and do the failed step again, one time only\./, "the accept step and the STOP line must allow the same retry");
});

test("the owner answers are a step after the accept gate, not part of the step for each finding (review 2026-12-24 0131, CR329-1)", () => {
  // Inside the step for each finding, a failed recheck could close the owner issue, and a recheck with no finding never read the answers.
  const list = steps(section("Recheck"));
  const accept = list.findIndex((step) => /\bAccept\b/.test(step));
  const answers = list.findIndex((step) => /owner answers/.test(step));
  assert.ok(accept !== -1 && answers > accept, `accept step ${accept + 1}, owner answers step ${answers + 1}`);
  assert.doesNotMatch(list[accept], /owner answers|close the owner issue/i, "the accept step does not read or close the owner issue");
  assert.match(list[answers], /also when no finding is left/, "a recheck with no finding still reads the owner answers");
  assert.match(list[answers], new RegExp(`Skip this step when step ${accept + 1} stopped the recheck`), `a stop in step ${accept + 1} skips the owner answers`);
  const cited = [...section("Owner steps").matchAll(/\(#recheck\), step (\d+)/g)].map(([, n]) => Number(n));
  assert.ok(cited.length > 0 && cited.every((n) => n === answers + 1), `Owner steps cite Recheck steps ${cited.join(", ")}, not ${answers + 1}`);
});

test("a reject replaces the whole Decision cell, and a finding that stays after npm audit fix goes to step 6 (review 2026-12-24 0131, CR329-2, CR323-3)", () => {
  const reject = section("Owner steps").split("\n").find((line) => /^\s+- Reject:/.test(line)) ?? "";
  assert.match(reject, /whole Decision cell/, "a rejected row must not still say \"Accepted by an agent\"");
  assert.match(reject, /must not still say "Accepted by an agent"/, "the reject bullet says that the row must not still say \"Accepted by an agent\"");
  const fix = steps(section("Recheck")).find((step) => /`npm audit fix`/.test(step)) ?? "";
  // npm can show fixAvailable for a fix outside a dependency range; step 6 covered only "no non-major fix" (PR 323 review, CR323-3).
  assert.match(fix, /stays after `npm audit fix`[^.]*\. Step 6 treats it as a finding with no non-major fix/, "step 2 says how step 6 treats a finding that stays after npm audit fix");
});

test("the stop, the version bump, the owner reject and the old bundle are covered (review 2026-12-24 0504, AD-1 to AD-4)", () => {
  const list = steps(section("Recheck"));
  const step = (pattern: RegExp) => list.find((item) => pattern.test(item)) ?? "";
  const gate = step(/\bAccept\b/);
  assert.match(gate, /If step 4 or step 5 fails, stop, also when no finding needs this step\./, "AD-1: the stop applies with no finding");
  assert.match(step(/`npm audit fix`/), /direct dependency has a fixed version in the same major, set that version in `package\.json`/, "AD-2: a pinned version gets a non-major bump");
  assert.match(gate, /Keep "Rejected by the owner on YYYY-MM-DD"/, "AD-3: a recheck does not erase a reject");
  const block = section("Evidence", 3);
  const clean = block.indexOf("\nrm -rf .cloudflare/output\n");
  assert.ok(clean !== -1 && clean < block.indexOf("\nnpm run build\n"), "AD-4: the old build output goes before the build");
  assert.match(step(/control count/), /The build must exit 0/, "AD-4: a failed build fails the step");
});

test("section() skips heading lines in a fenced code block (#328, N3)", () => {
  // A "## " shell comment in an Evidence code block ended the section. Then test 4 asked for a bullet that was there (#325 re-check, N3).
  const text = ["## A", "```bash", "### Evidence", "```", "### Evidence", "```bash", "## not a heading", "### not a heading", "```", "- kept", "## B", "- not kept"].join("\n");
  assert.equal(section("Evidence", 3, text), "```bash\n## not a heading\n### not a heading\n```\n- kept");
});

test("a stop in the accept step skips each later step, and each later step says so (#328, TP333-3)", () => {
  // Step 7 said "Skip this step when step 6 stopped the recheck", and step 8 did not. So after a stop, a reader
  // could still update this file and open the next recheck issue (PR #333 review, TP333-3).
  const list = steps(section("Recheck"));
  const accept = list.findIndex((step) => /\bAccept\b/.test(step));
  const later = list.map((_, i) => i + 1).slice(accept + 1);
  const named = /A stop skips steps? ([^.]+)\./.exec(list[accept])?.[1].match(/\d+/g)?.map(Number) ?? [];
  assert.deepEqual(named, later, `the accept step must say "A stop skips steps ${later.join(" and ")}."`);
  const skip = `Skip this step when step ${accept + 1} stopped the recheck.`;
  for (const n of later) assert.ok(list[n - 1].includes(skip), `step ${n} must say "${skip}"`);
});

test("the owner issue closes only in the row Merged, after the pull request that applies the answers merges (#328, N1, TP333-4)", () => {
  // Step 7 said to close the owner issue when "this file shows it". So an agent could close it before the
  // change was on master (#325 re-check, N1). Since #321 the rule is only in the Issue states table.
  const closes = (text: string) => text.split(/(?<=\.)\s+|\n/).filter((line) => /\bclos\w*\b[^.]*\bowner issue\b|\bowner issue\b[^.]*\bclos/i.test(line) && !/^\s*(?:- )?Do not /.test(line));
  const rows = stateRows().filter(([, , , action]) => closes(action ?? "").length > 0).map(([state]) => state);
  assert.deepEqual(rows, ["Merged"], "only the row Merged of the Issue states table must close the owner issue");
  const answers = steps(section("Recheck")).find((step) => /owner answers/.test(step));
  assert.ok(answers, 'no Recheck step says "owner answers". Step 7 must start "Read the owner answers on the owner issue"');
  assert.match(answers, /Do not close the owner issue in this step \(\[Issue states\]\(#issue-states\), row Merged\)\./, 'the owner answers step must say "Do not close the owner issue in this step ([Issue states](#issue-states), row Merged)."');
  // #328 fix round 1, L1: a sentence that closes the owner issue at another time must fail (mutant M-A).
  const early = closes(`${section("Recheck")}\n${section("Owner steps")}`);
  assert.deepEqual(early, [], `Recheck and Owner steps must not close the owner issue. Remove: ${early.map((line) => `"${line.trim()}"`).join(", ")}`);
  // The merge of PR #329 closed #324 from a close phrase that the record text suggested (RCA 2026-12-24).
  const keyword = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+\[?(?:[\w.-]+\/[\w.-]+)?#\d+/i.exec(doc);
  assert.equal(keyword, null, `the record must not have a closing keyword phrase, such as "${keyword?.[0]}". Write "the owner issue", or "#N" with no close word before it`);
});

test("each owner action that starts the recheck now replaces the whole start sentence of the recheck issue body (#328, N2; #321, TPC357-3)", () => {
  // The old step changed "Start on 2027-01-23" to "Start now". Then the #321 body read
  // "Start now, or earlier at the next bump ..." (#325 re-check, N2).
  const rule = 'replace the whole sentence that starts with "Start on YYYY-MM-DD" with "Start now."';
  const rows = stateRows().filter(([, , actor, action]) => actor === "Owner" && /Start now/i.test(action));
  // After a stop, the body can still give a later start date, and the label change alone does not start the recheck (TPC357-3).
  assert.deepEqual(rows.map(([state, , , , next]) => `${state} to ${next}`), ["Waiting to Waiting", "Stopped to Waiting"], "the owner can start the recheck now before its start date and after a stop");
  for (const [state, , , action] of rows) {
    // #328 fix round 1, L1: the rest of the action must not keep an old edit (mutant M-D).
    const rest = action.replace(rule, "");
    assert.ok(rest !== action && !/Start now|"Start on|date of today/i.test(rest), `the "${state}" row must say only: ${rule} It says: ${action}`);
  }
});

test("each state in Issue states has an exit to another state, and each row names an actor of the list (#328, RCA 2026-12-24)", () => {
  // Each review round found one more state with no next step: how to start early (UA325-1), then what to do after
  // a stop (UA328-1). The table puts each state and its exits in one place (docs/reviews/2026-12-24-rca-audit-record-loop.md).
  const actors = new Set([...section("Issue states").matchAll(/^- \*\*([^*]+):\*\* /gm)].map(([, name]) => name));
  assert.ok(actors.size > 0, 'Issue states must list each actor in a bullet "- **Name:** what it is"');
  const [header, ...rows] = stateRows();
  assert.deepEqual(header, ["State", "Event", "Actor", "Issue action", "Next state"], "the Issue states table must have the columns State, Event, Actor, Issue action and Next state");
  for (const [state, event, actor, action] of rows) {
    assert.ok(event && action, `the row of "${state}" must have an event and an issue action`);
    assert.ok(actors.has(actor), `the row "${state}: ${event}" must name an actor of the list (${[...actors].join(", ")}), not "${actor}"`);
  }
  const states = new Set(rows.flatMap(([state, , , , next]) => [state, next]));
  for (const state of ["Waiting", "Recheck running", "Stopped", "Answers PR open", "Merged"]) assert.ok(states.has(state), `the table must have the state "${state}"`);
  for (const state of states) assert.ok(rows.some(([from, , , , to]) => from === state && to !== state), `the state "${state}" must have an exit: a row that starts in "${state}" and ends in another state`);
  assert.match(section("Recheck"), /\(#issue-states\)/, 'Recheck must link to the table: "[Issue states](#issue-states)"');
});

test("the recheck issue has ready-for-human in the state Stopped, and in no other state (#321, notes 7 and 9, TPC357-1)", () => {
  // A closed pull request put the state back to Waiting, with `ready-for-agent` and a past start date. So the next run took the issue again at once.
  const label = (from: string, to: string) => `Replace the label \`${from}\` with \`${to}\` on the recheck issue.`;
  const rows = stateRows().slice(1);
  for (const [state, event, , action, next] of rows) {
    const want = state === next ? [] : next === "Stopped" ? [label("ready-for-agent", "ready-for-human")] : state === "Stopped" ? [label("ready-for-human", "ready-for-agent")] : [];
    const changes = action.split(/(?<=\.)\s+/).filter((sentence) => /\blabels?\b.*\bthe recheck issue\b/i.test(sentence));
    assert.deepEqual(changes, want, `the row "${state}: ${event}" goes to "${next}", so its label changes on the recheck issue must be: ${want.join(" ") || "none"}`);
  }
  const closed = rows.find(([, event]) => /closes the pull request without a merge/.test(event));
  assert.equal(closed?.[4], "Stopped", "when the owner closes the pull request without a merge, the next state must be Stopped, so that no run takes the issue again at once");
});

test("the rows of a run claim the recheck issue, link the pull request and keep each new owner item open (#321, notes 1, 4, 6 and 8)", () => {
  const rows = stateRows().slice(1);
  const action = (from: string, to: string) => rows.find(([state, , actor, , next]) => state === from && next === to && actor === "Recheck agent")?.[3] ?? "";
  const pass = action("Recheck running", "Answers PR open");
  for (const [text, need] of [
    // Note 4: pull-tickets does not skip an issue that has an open pull request. The claim and the link show it to a second run.
    [action("Waiting", "Recheck running"), "Assign the recheck issue to the run."],
    [pass, "Write a comment that links the pull request on the recheck issue"],
    // Note 1: a close keyword closes the owner issue at the merge, with no comment that links the change.
    [pass, "Do not put a close keyword before the number of the owner issue"],
    // Note 8: the owner issue can close while a new row still says "Owner to confirm".
    [pass, "If no owner issue is open, open a new one"],
    [rows.find(([state]) => state === "Merged")?.[3] ?? "", "Close the owner issue only when the **Open owner items** line has no item left."],
    // Note 6: a review that asks for changes had no row.
    [action("Answers PR open", "Answers PR open"), "Fix the pull request on its branch."],
  ]) assert.ok(text.includes(need), `the Issue states table must say "${need}". The row says "${text}"`);
});

test("Owner steps points to the rows of the owner and does not repeat them (review 2026-12-25 0131, R1; #321, TPC357-2, TPC357-3)", () => {
  // Owner steps had a copy of these actions. First the copy missed the label change after a stop (R1), then the start
  // date and the stop issue (TPC357-3). So only the table has the issue actions of the owner.
  const owner = section("Owner steps");
  assert.match(owner, /rows with the actor Owner in \[Issue states\]\(#issue-states\)/, 'Owner steps must say "the rows with the actor Owner in [Issue states](#issue-states)"');
  const copies = owner.split(/(?<=\.)\s+|\n/).filter((line) => /Start now|Start on|ready-for-human|\bclos\w* (?:the|a|each) \w+ issue/i.test(line));
  assert.deepEqual(copies, [], `Owner steps must not repeat an action of the Issue states table. Remove: ${copies.map((line) => `"${line.trim()}"`).join(", ")}`);
  // Each recheck opens a new recheck issue, and the owner issue can change (#321, note 8). So one place has the numbers.
  for (const heading of ["Owner steps", "Recheck", "Issue states"]) assert.doesNotMatch(section(heading), /CoursesPlanner\/issues\/\d+/, `"${heading}" must not link an issue of this repo. Link the recheck issue and the owner issue only at the top of the file`);
});
