---
reviewed_head_sha: ee313b2c650744d26e89706e19eef19715de1d9e
---

# Issue #236: user advocate review

- Issue: https://github.com/johnyuencm/CoursesPlanner/issues/236
- Base: `7589da54de7cacfde90fa33db2a84d51f6815c7c` (origin/master)
- Head: `ee313b2c650744d26e89706e19eef19715de1d9e`
- Scope: `components/roadmap-selector.tsx` (status line texts, retry flag, F1 order).
- Prior seats: `docs/reviews/2026-12-16-issue236-tech_lead-project_manager.md` (PASS-WITH-NITS).

## Verdict

**PASS-WITH-NITS.**

The change solves the three problems of the issue for the first and the second press.
The text is true in every case that I ran or traced, with one small exception (U3).
Focus and the live region stay correct.
No finding is high or medium.

```
first failure        retry fails again          new select choice fails
"Unable to load X"  ->  "Still unable to load X  ->  "Unable to load X ..."
 + Retry              ... If this continues,        (flag cleared)
                      try again later." + Retry
                            |
                     3rd, 4th press: same text, only "Loading X..." flashes (U1)
```

## Findings

| ID | Severity | Location | Finding |
|----|----------|----------|---------|
| U1 | low | `components/roadmap-selector.tsx:114-116` | From the third press on, the text does not change. Press 2 and press 3 give the same "Still unable ..." text. Only a short "Loading programs…" flash shows the press. This is the original #224 U1 problem, one press later. The live region announces each press, because the text goes to "Loading…" and back. A sighted user on a fast failure can again think that Retry did nothing. The issue offered "the time of the last try" as one option. The "Done when" text (a different text for a repeated failure) is met. |
| U2 | low | `components/roadmap-selector.tsx:36`, `:115` | For an unreadable answer (200 with body `null`), the full text is "Wait a minute, then retry. If this continues, try again later." Both steps tell the user to wait. The issue said that a wait may not help for a server bug. The user gets no other path, for example how to report the problem. The "Done when" text asks only for "If this continues, try again later.", so this is met. |
| U3 | low | `components/roadmap-selector.tsx:196` | The per-university list text uses one flag for all universities. After "Retry loading programs" on the default view, a university that fails for the first time also gets "Still unable to load programs for <name>". That text is false for that university. Rare: it needs a second university to fail between two list loads. Found by code reading, not run live. |
| U4 | low, pre-existing | explore page, happy path | The stress walk measured CLS 0.245 on the explore page with `/api/roadmaps` held for 2500 ms. The #236 diff changes only error branches and one state hook, so the happy-path DOM is the same as on base. I did not run the walk on base to prove it. Out of scope for #236. |

The tech_lead and project_manager items L2 (Back keeps the flag) and L4 (parent error status) stay disclosed.
I traced L2 from the user's side. Back shows only when a university is selected, and each select change clears the flag.
After Back, the list text uses the key `list programs`, which no programs or roadmap retry sets.
So, in the current flows, Back cannot cause a false "Still unable". L2 has no user impact today.

## User-side judgement

- **Clear:** Yes. "Still unable" is at the start of the line, where the eye goes first. It reads as a sentence. Screen readers read it in full.
- **True:** Yes for each case I ran: first failure, repeated failure, new choice after a failure, university list retry, roadmap 200-null, offline programs. The L1 fix holds: the flag names the load, so a list retry that lands with a lost program list says "Unable". U3 is the one false case, and it is rare.
- **Helpful:** Partly. "If this continues, try again later." gives a next step and a stop point. It is still a wait (U2).
- **Press visible:** Yes for press 2. Weak for press 3 and later (U1).
- **Focus:** Stays on the status line after a repeated failure. Tab from the status line reaches the Retry button. Focus moves to the select when the load lands. All seen live.
- **Live region:** `role="status" aria-live="polite"` at `:193` is unchanged. A MutationObserver saw "Loading programs…" then "Still unable …" on each press, so each press makes a new announcement.
- **F1:** `onRoadmapChange` now runs after the try block (`:306-308`). A parent error no longer shows the "could not be read" text. Not reachable with the current parent. Covered by unit test, not live.

## Shneiderman rules (status line only)

| Rule | Note |
|------|------|
| Consistency | Same "Unable / Still unable ... Retry loading X" pattern for all four loads. |
| Shortcuts | Keyboard: Tab to Retry, Enter. No extra shortcut needed for an error path. |
| Informative feedback | Good for press 2. Weak for press 3+ (U1). |
| Closure | On success, focus moves to the select and the status says what shows. |
| Simple error handling | Reason plus one Retry button plus "try again later". |
| Easy reversal | Back and select changes reset the state. No destructive step. |
| Internal locus of control | Focus moves only after a retry, not after a click on the status line. |
| Short-term memory | The text repeats the noun (programs, roadmap). The user does not need to remember what failed. |
| Clarity, hierarchy, access | Error text uses the existing error style. The meaning is in words, not color only. No horizontal scroll at 390 px and 1280 px. |

## Checks run

| Check | Result |
|-------|--------|
| `npm run typecheck && npm test` | PASS: 463 tests, 0 fail |
| `npm run build` | PASS |
| `docs/reviews/2026-12-16-issue236-live-proof.cjs` on wrangler dev, port 8798 | PASS: 32 PASS, 0 FAIL, exit 0 |
| `docs/reviews/2026-12-13-issue220-live-proof.cjs` on the same server | PASS: 130 PASS, 0 FAIL, exit 0 |
| Own probe: three Retry presses, programs offline, 390 px | Press 1-3 all "Still unable ..."; focus on status line; live region changes twice per press (U1) |
| designing-ux-mechanics `stress-walk.mjs`, explore page, throttle 2500 ms | see table below |

Stress walk result:

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| D1 | No empty state before the first answer | Roadmap selector universities | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Roadmap selector universities | FAIL | CLS 0.245 (U4, pre-existing) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

Manual checklist items that apply to this change:

| Item | Result | Reason |
|------|--------|--------|
| N1-N6 | NOT TESTED | No navigation change in #236. |
| L2-L4 | NOT TESTED | No layer in the selector. |
| D2, D3, D5 | NOT TESTED | No cache or data-flow change in #236. |
| D4 | PASS | Each error is in place, says what to do, and offers Retry (live proof). |
| A1 | PASS | Retry shows "Loading…" at once (issue220 proof). |
| A2 | NOT TESTED | Retry is not a send; a second press starts a new request and cancels the old one by design. |
| A3-A6 | NOT TESTED | No send action in this change. |
| M2-M5 | NOT TESTED | No motion change. |

I stopped only the wrangler processes that I started, by PID. I removed `dist`, `.vinext`, `.wrangler` and `.next` after each run.

## Not checked

- The stress walk and the CLS value on base `7589da54` (U4 is pre-existing by diff reading only).
- U3 live: needs a second university to fail between two list loads.
- A real screen reader. I checked the live region with the DOM and the accessibility tree only.
- F1 live: the current parent cannot throw.
