---
reviewed_head_sha: 579bf829e26452d5e4574c68fd855c6fc4f34354
---

# Review: #325, the low items of PR #323 (user_advocate)

- **Issue:** [#325](https://github.com/johnyuencm/CoursesPlanner/issues/325). Owner issue: [#324](https://github.com/johnyuencm/CoursesPlanner/issues/324). Recheck issue: [#321](https://github.com/johnyuencm/CoursesPlanner/issues/321).
- **Diff:** `3f613c0..579bf82`. Light copy `.worktrees/seat-325-ua` at `a93efe0` (adds only the TL+PM review).
- **Seat:** user_advocate, runs last. This review does not repeat L1 to L4 of `docs/reviews/2026-12-23-325-tech_lead-project_manager.md`.
- **Date:** 2026-12-23

## Verdict

**PASS-WITH-NITS.** The owner can answer #324 with the new text and no other context. The recheck agent can follow "Recheck" without a guess about the Node version or where to read the answers. One medium finding: the text promises that a comment on #321 starts a recheck, but nothing reads #321 comments. It does not block the merge, but fix the wording before the #324 comment is posted.

```mermaid
flowchart LR
  O["Owner reads #324 + comment"] -->|"comment per item"| C["#324 comments"]
  C -->|"2027-01-23"| R["Recheck agent (#321), step 6"]
  R -->|"confirm"| T["row: Confirmed by the owner"]
  R -->|"reject"| F["row: Rejected + fix issue ready-for-agent"]
  O -.->|"comment on #321 to start early"| X["no watcher (UA325-1)"]
```

## Commands and exit codes

Node v22.23.5, npm 10.9.9, in the light copy.

| Command | Exit | Result |
|---|---|---|
| `npm test` | 0 | tests 522, pass 522, fail 0. |
| `node artifacts/issue-325/mutants.mjs` | 0 | `none` green. 4 of 4 wrong records red, each with a named message. |
| `gh api repos/johnyuencm/CoursesPlanner/issues/321` | 0 | open, label `ready-for-agent`. Body says "Start on 2027-01-23". |
| `gh api repos/johnyuencm/CoursesPlanner/issues/324` | 0 | open, 0 comments, label `ready-for-human`. |
| `ls .github/workflows` | 0 | `ci.yml` only. No `issue_comment` workflow. GitHub Actions on the org is blocked by billing. |

## Walk 1: the owner answers #324

I read only the #324 body and `artifacts/issue-325/comment-324.md`, as the owner will.

| Question of the owner | Answer in the text | State |
|---|---|---|
| Where do I answer? | Comment on #324, "`parse5` row: confirm" (`comment-324.md:4`). | Clear |
| Do I edit the file? | No. #321 updates it (`comment-324.md:5`, record `:156`). | Clear |
| What does a reject start? | A fix issue `ready-for-agent`, with the facts (`comment-324.md:6`, record `:161-164`). | Clear |
| When does the reject take effect? | At the recheck, 2027-01-23, or "write a comment on #321" (`comment-324.md:5`). | False promise (UA325-1) |
| Pass result of the vinext page? | No advisory lists `vinext` 1.4.9 or `@vinext/cloudflare` 1.5.1 (`comment-324.md:7`). Versions match the **Base** line (`:5`). | Clear |
| What if the page lists one? | GHSA ID in a comment on #321, "An agent then does the recheck at once" (`comment-324.md:7`). | False promise (UA325-1) |

## Walk 2: the recheck agent (#321)

| Question of the agent | Answer in the text | State |
|---|---|---|
| Which Node? | Node 24; other `engines` versions give the same findings (record `:177-179`). The cloud has Node 22.23.5; `:178` covers it. | Clear |
| Where are the answers? | "Read the owner answers on the owner issue (now #324)" (`:192`), then [Owner steps](#owner-steps). | Clear |
| What text goes in the row? | "Confirmed by the owner on YYYY-MM-DD" or "Rejected by the owner on YYYY-MM-DD", with a link (`:157-158`). | Clear |
| What does a reject start? | A fix issue `ready-for-agent` (`:158`), with the facts of `:161-164`. | Clear |
| A later recheck: keep a confirmed row? | Step 6 says "For another package, write 'Owner to confirm' in its row" (`:191`). | Guess (UA325-2) |
| Close #324 after the answers? | Not said. | Guess (UA325-3) |

## Findings

### UA325-1 (medium): "write a comment on #321" does not start anything

- **Where:** `docs/security/audit-decisions.md:160`, `:166`; `artifacts/issue-325/comment-324.md:5`, `:7`.
- **What:** the text says a comment on #321 starts the recheck, and that after a GHSA comment "An agent then does the recheck at once". No workflow or routine reads #321 comments (`.github/workflows` has only `ci.yml`). The #321 body tells an agent to "Start on 2027-01-23". An agent that picks up #321 by its label can read the body and wait.
- **Effect on the user:** the owner thinks a reject or a new `vinext` advisory is in work. It can wait up to one month with no signal. For a `vinext` advisory, the code is in the Worker bundle. This is false information on the one path that is urgent.

### UA325-2 (low): Recheck step 6 can reset a confirmed row

- **Where:** `docs/security/audit-decisions.md:191` against `:157`.
- **What:** step 6 says "The owner decision names only `ws`, `fflate` and `terser`. For another package, write 'Owner to confirm' in its row." After the owner confirms `parse5`, the recheck after #321 reads this literally and writes "Owner to confirm" again. The text does not say that a "Confirmed by the owner" row keeps its state while the advisories stay the same.

### UA325-3 (low): no step closes #324 or changes its label

- **Where:** `docs/security/audit-decisions.md:192`, `:194-195`.
- **What:** step 6 reads the answers. Step 7 updates the file. No step closes #324, or removes `ready-for-human`, after all items have an answer. The owner keeps an open issue that is already done.

### UA325-4 (low): the test 4 message does not say the form of the Evidence bullet

- **Where:** `tests/audit-decisions.test.ts:93`.
- **What:** the message is "the domutils row names htmlparser2, but the loop has no line for htmlparser2, and Evidence does not say why". It names the two fixes (a loop line, or a reason). It does not say that the reason must be a bullet that starts with "- The loop has no line for `htmlparser2`". A future editor who writes the reason in other words still gets a red test, and must read `:88` to learn the form. The message of test 7 (`:127`) is clear.

### UA325-5 (low): the first line of the #324 comment is review jargon

- **Where:** `artifacts/issue-325/comment-324.md:1`.
- **What:** "This is review item UA323-2 of PR #323. #325 adds these steps to the record." The owner needs the task first. The review IDs do not help the owner answer.

## Interaction design (documentation surface)

There is no GUI, so the `designing-ux-mechanics` stress walk does not apply. The surface is the record, the #324 comment and the test messages.

- **Consistency:** the same words in the record and the comment ("Owner to confirm", "Confirmed by the owner on YYYY-MM-DD"). Pass.
- **Shortcuts:** the comment gives one example answer line to copy. Pass.
- **Informative feedback:** the owner gets no signal that #321 read the answer until the recheck. See UA325-1.
- **Closure:** the agent links each row to the comment. #324 has no close step (UA325-3).
- **Simple error handling:** a ticked box alone is called out as "not an answer". Test messages name the row and the package. Pass, with UA325-4.
- **Easy reversal:** a later comment can change an answer, but the text does not say which comment wins. Not a finding: the latest comment is the natural reading.
- **Internal locus of control:** the owner does not edit the file. Pass.
- **Reduced memory load:** the comment repeats the facts of a reject, so the owner does not open the record. Pass.
- **Clarity, hierarchy, accessibility:** short bullets, bold labels, no information by color. The Mermaid chart in the record has the same facts in the table text. Pass.

## Problem solved

Yes for UA323-1 to UA323-3. The owner can answer, and the agent can apply the answer. UA325-1 is a gap in the "start early" path only.
