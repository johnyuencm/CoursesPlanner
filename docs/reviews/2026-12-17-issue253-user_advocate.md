---
reviewed_head_sha: fa952e7d89bd1b1cbf2edd0d0d3a42e909e6f24b
---
# Issue 253 user advocate review

Seat: user advocate (last seat, after tech lead and project manager).
Worktree: `.worktrees/ua253`, detached at `fa952e7`. Base: `7589da5`.
Scope: test tooling only. The app code does not change.

## Verdict

PASS. Two low findings. No high or medium finding.

The users of this change are the developers and agents who run the #218 proof.
Through them, the end users are people who use a screen reader or who see the loading box.
The proof now guards both user rules on a fast local server:

```text
cold load, map code held 600 ms  -> loading text said -> "Course map loaded." said   (#218)
cold load, no hold (fast)        -> no visible box, no loading text, no message     (#212)
hold matched no script           -> ERROR line, exit 2 (no false PASS)
```

## Findings

### 1. Low: the proof header does not say that the fast-load case needs a fast local server

- Evidence: `docs/reviews/2026-12-14-issue218-browser-proof.cjs:3-4` and `:160` say "fast local server" as a fact, not as a precondition.
- The usage text (`:18`) accepts any base URL.
- Only the record says the limit: `docs/reviews/2026-12-17-issue253-verification.md:243` ("On a remote server, for example the live site, the fast-load case can fail. Run the proof on a local `wrangler dev`.").
- User effect: a developer who runs the proof against the live site can get two fast-load FAIL lines with no app bug. The FAIL detail shows the opacity, but not that the server was too slow. The developer must find the record to learn why.

### 2. Low: the visual half of the fast-load check depends on one CSS class

- Evidence: `docs/reviews/2026-12-14-issue218-browser-proof.cjs:61` reads only `.loading-state` boxes.
- If a later change renames the class, `loadingOpacity` stays 0, and the visual half passes with no box found.
- The speech half (`:170`, the loading text in the status log) still guards the screen reader user. So a full false PASS needs a rename of both the class and the text.
- Nothing in the proof asserts that the slow cold load found a `.loading-state` box. Such an assert would show the selector still matches.

## Checks

| Check | Result |
|---|---|
| `npm run typecheck && npm test` | PASS. 458 tests, 0 fail. |
| `npm run build` | PASS. "Build complete." |
| `wrangler dev` on port 8804, then the #218 proof, run 1 | exit 0, 30 PASS, 0 FAIL |
| Same, run 2 | exit 0, 30 PASS, 0 FAIL |
| Mutant A (user cares: a sighted user sees a flash of the loading box on a fast load). `animationDelay: \`0ms\`` in `components/ui.tsx` (visual only, speech unchanged). | exit 1, 28 PASS, 2 FAIL. Both are "fast load: no loading text shows or speaks", with detail "highest opacity of the loading box 1; heard []". The FAIL names the real cause (visual, not speech). |
| Mutant B (the hold silently stops working). Copy of the proof with `MAP_CODE` set to a text that no script has, on the Mutant A build. | exit 2. The last line is `ERROR [desktop 1280px] [phone 390px]: no script had the text "No such text zz", so the proof did not hold the map code. Put a text that only the map code has in MAP_CODE.` The ERROR tells the user how to recover. |
| Mutant revert | `git checkout -- components/ui.tsx`. `git status` shows only the `node_modules` link. |
| Cleanup | Wrangler stopped by its process group (PGID 22364, earlier 21762). `rm -rf dist .vinext .wrangler .next` done. |

Fast-load lines from run 1 (baseline):

```text
PASS [desktop 1280px] fast load: no loading text shows or speaks (highest opacity of the loading box 0; heard [])
PASS [desktop 1280px] fast load: Course map loaded. does not speak ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."}])
```

## Interaction design (CLI output of the proof)

There is no app UI change, so the `designing-ux-mechanics` stress walk does not apply. The surface is the proof's console output and its file header.

- Consistency: the new checks use the same `PASS|FAIL [view] name (detail)` form as the old checks.
- Shortcuts: one command runs all 30 checks. The program path stays optional.
- Informative feedback: each FAIL detail shows the measured opacity and the heard text (finding 1 of the tech lead review is fixed at `:170`).
- Closure: the last stdout line is the count. Exit codes 0, 1 and 2 are in the header (`:12-13`).
- Simple error handling: the exit 2 ERROR says what to change (`MAP_CODE`). The missing base URL gives a usage line.
- Easy reversal: the proof is read-only on the app. It closes each browser context.
- Internal locus of control: the user picks the base URL and the program path.
- Short-term memory load: the header lists the four run steps in order, with the ENOTEMPTY note. The record holds the timing evidence.
- Accessibility: plain text, no color, works in a TTY.

## Observation outside scope

Each cold load of a program Explore page puts "Loading universities…" and then "Select a university to browse its ready programs." in a status region (see the run 1 log above). A screen reader user who opens a program page can hear a "select a university" prompt. This is not from #253, and the proof does not check it. Triage it as its own issue if it is not known.

## Not checked

- No run on a slow server, the live site, or with network throttling.
- No run with a real screen reader. The proof reads the status regions in the DOM.
- The timing script `docs/reviews/2026-12-17-issue253-fast-load-timing.cjs` was read, not run.
- The 300 ms delay against the React fallback throttle race is in follow-up #265. This seat did not test it.
