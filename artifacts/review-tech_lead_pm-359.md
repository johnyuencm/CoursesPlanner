---
reviewed_head_sha: 2560808c2d311726cc1f168a2fac1aad7c025ad6
ticket: 359
seats: tech_lead + project_manager (combined)
verdict: PASS
---

# Review #359: mouse drag drops one term to the right

**PASS.** No high or medium findings.

## Acceptance criteria (Chromium, `vite build` + preview, head vs. the same tree with `closestCenter` only)

| Done when | Status | Evidence |
|---|---|---|
| Lands in the term under the pointer at 10/50/90%, 1280 and 1600 px | met | Real drops of CS 5100 into Spring 2027: 6/6 correct. Base: 50% and 90% highlight Summer 2027 Co-op. |
| Highlighted term gets the course | met | Highlight equals the landed term in 6/6 column drops and in the rail, gap and above-header drops. |
| Keyboard drag still works | met | Space, 10x ArrowRight, Space lands in Spring 2027, same as base, both widths. dnd-kit gives no pointer for a keyboard activator, so `closestCenter` runs. |
| A test covers the collision choice | met | `tests/drag-collision.test.ts`; mutants "closestCenter only" (1 fail) and "pointer only" (2 fail) are caught. |

`npm test`: 617/617. `tsc --noEmit`: clean. `vite build`: complete.

Design and scope: matches the ticket's suggested fix. 3 files, `lib/drag-collision.ts:8-11` plus one wiring line. No new dependency, no catch, no skipped or loosened test. Rollback is a plain revert.

## Findings

1. **low** — Wiring is untested. `components/planner-board.tsx:369` set to `collisionDetection={undefined}` leaves 617/617 green. The criterion asks for a test of the choice, which exists.
2. **low** — Open edge, release over the right rail. `pointerWithin` uses unclipped droppable rects, so a term scrolled out of `.semester-board` (`app/globals.css:634`, `overflow-x: auto`) can be hit under the rail while the board is still auto-scrolling. Seen at 1280 px: release 15 px inside the rail landed in Fall 2027 (x 678-926, board edge 913, pointer 944). Judgement: not a blocker.
   - Base does the same kind of thing: the same release landed in Spring 2028 at x 914-1162, wholly off the visible board. A release over the rail never cancelled the drag.
   - The highlight still equals the result, and the board auto-scrolls towards the term.
   - Once auto-scroll reaches the end, no term is under the rail and the fallback picks the last visible one (1280 and 1600 px).
   - Worth a follow-up only if "release outside the board cancels" is wanted. That is new behaviour, outside #359.
3. **low** — Outside every term the old card-centre bias remains, by design of the fallback. A release 20 px above the Spring 2027 column lands in Summer 2027 Co-op (same as base). The ticket's criterion covers the pointer inside a column only. The 12 px gap between columns resolves to an adjacent term.

## Not checked

Touch input, browsers other than Chromium, and a release over a term hidden past the left edge of the board.

## Cleanup

Preview server on port 3597 stopped. Build output in `.worktrees/359-tl` removed. The one temporary product edit there was restored. Nothing committed.
