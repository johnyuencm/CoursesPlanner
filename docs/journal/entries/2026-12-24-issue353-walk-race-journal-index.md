# 2026-12-24 issue 353: the #77 walk waits for the file chooser safely, and the journal index is complete

- Cause: the #77 live walk started the file chooser wait and the Enter press in one `Promise.all`. Playwright turns on file chooser interception only while a listener exists, so the press could open the chooser first. The event was lost, and the walk timed out at step 2.
- Fix: one `page.on('filechooser', () => {})` right after `newPage()`. Interception is on before the page loads.
- Runs: RED 2 of 2 exit 2. GREEN 6 of 6 exit 0, 36 of 36 checks each. Wrong fixes (no listener, a listener just before the press, a 60 s wait) failed in 2 to 4 of 5 or 6 runs. The fix passed 11 of 11 mutant-script runs.
- `docs/JOURNAL.md`: 21 entry files of 2026-12-16 to 2026-12-24 had no index line. Each has one now.
- Verify on Node 24 and 22: `npm ci`, typecheck, test (608) and build exit 0.
- Record: `docs/reviews/2026-12-24-issue353-verification.md`.
