---
reviewed_head_sha: 576639455b53bb98ac47c30ab6b3d0d56f01a941
prior_reviewed_head_sha: b8c5514294d9b054bc5b86f65b06aa5d08ef61f6
---

# Issue #162 tech lead re-check

Seat: tech_lead (re-check). Scope: the fix round `b8c5514..5766394`, with the merge of origin/master `34d6a6e` (PR #286).

## Verdict

PASS. M1 and M2 are closed. L1, L2, L3 and PM L2 are closed. L5 stays open, and it is pre-existing from #286. Two new low findings.

## Earlier findings

| Id | Verdict | Evidence |
|---|---|---|
| M1 refresh toast replaces a live Undo | closed | `components/app-provider.tsx:237-241`. See "M1 analysis". Test `tests/app-provider.test.ts:207`. Two mutants killed. |
| M2 Overview CLS worse at tall windows | closed | `app/globals.css:600-605`. Head log: Overview CLS 0.0000 at 1280x800, 390x844, 1280x1440, 1920x1080; 0.0031 at 768x1024. Base: 0.1285, 0.5593, 0.1326, 0.0622, 0.3114. |
| L1 Try again stacks refresh requests | closed | `components/app-provider.tsx:227-230`, reset in `finally` at `:267`. Test `tests/app-provider.test.ts:277`. |
| L2 warning toast is not an alert | closed | `components/app-shell.tsx:176-177`. Test `tests/app-provider.test.ts:111,156`. See N2. |
| L3 test gap | closed | `tests/app-provider.test.ts:207,277,368`. |
| PM L2 focus after Try again | closed | `components/app-shell.tsx:151`: focus moves to Dismiss only when focus is on `<body>`. Test `tests/app-provider.test.ts:368,400`. |
| L5 keepUndo merges into any live action toast | open, pre-existing | `announce` keepUndo branch (`components/app-provider.tsx:205-213`) has no diff against `34d6a6e`. It checks `kept?.action`, not an Undo flag. This PR does not widen it: the only other action toasts are plan Undo toasts, the Pathways reset Undo (`components/pathways-workspace.tsx:122`), and the refresh Try again, which `refreshNotice` excludes. |

## M1 analysis

`outcome` sets `keepUndo = shown.current?.id !== refreshNotice.current`.

```
shown toast            keepUndo  announce result          refreshNotice
none                   true      no action: new toast     new id
plain toast            true      no action: new toast     new id
last refresh toast     false     new toast (replace)      new id
live Undo              true      merge, returns Undo id   unchanged
withdrawn Undo         true      action gone: new toast   new id
```

- Ids are monotonic from 1. `refreshNotice` starts at 0, so `undefined !== 0` and a missing toast never matches.
- Undo expired: Undo toasts have no timer (`components/app-shell.tsx:143-147`). Dismissed: `shown` is null, so the refresh toast is new.
- Two refreshes: the `refreshing` guard drops the second while the first runs. A later refresh over a merged toast replaces only the refresh text, because `undoMessage` is kept (`:209`). The test checks this.
- Undo after merged text: the merged notice keeps `id`, `action` and `planVersion` of the Undo. The test checks that Undo reverses the right change, twice.
- `refreshNotice` holds only a number. It does not leak. A stale value is harmless: ids do not repeat.
- `shown.current` is written during render. This is the #286 pattern. It is not new.

Mutants on `components/app-provider.tsx` (restored after; `diff -q` with the 162 worktree is clean):

| Mutant | Result |
|---|---|
| `keepUndo: true` always | killed, 3 tests fail (`tests/app-provider.test.ts:75,207,368`) |
| drop `if (id !== shownId)` guard | killed, 1 test fails (`tests/app-provider.test.ts:207`) |

## M2 analysis

- The box shows only in the `!catalog || !progress` branch (`components/overview.tsx:22`). The loaded branch renders a new tree with no `.quiet-placeholder`. The box is removed on load.
- A refresh keeps `catalog`, so a refresh does not show the box again.
- The box can be taller than the loaded view. Then the page text moves up on load. The live proof shows at most 0.0031 for the default plan.
- The heights are magic numbers. The `shortcut:` comment at `app/globals.css:602` names the limit and the upgrade trigger. For a placeholder this trade-off is acceptable.

## New findings

| Id | Severity | Finding |
|---|---|---|
| N1 | low | A refresh failure merged under a live Undo keeps the tone of the Undo. It shows the check icon and green style, and it goes to the polite region, not the alert region. `components/app-provider.tsx:210` keeps `kept` fields, `:262` asks for `tone: "warning"`. The failure text is still there, and the Undo stays, so no data is at risk. |
| N2 | low | L2 makes every warning toast an alert, not only the refresh failure. About 25 callers send `WARNING` or `tone: "warning"`: `components/app-provider.tsx:470-553`, `components/planner-board.tsx:113,285,286,298,316`, `components/course-dialogs.tsx:74`, `components/course-graph.tsx:750,755`, `components/pathways-workspace.tsx:124`. All are direct results of a user action that did not work, so an alert fits. Record it as a deliberate scope change. |

## Gates (seat copy `.worktrees/162-tl2`, same files as head)

- `npm test`: 490 pass, 0 fail, 0 skipped.
- `npx tsc --noEmit`: exit 0.
- No test was skipped, disabled or loosened in the diff.
