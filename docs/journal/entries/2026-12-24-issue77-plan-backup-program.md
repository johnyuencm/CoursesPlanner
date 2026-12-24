# 2026-12-24 issue 77: a plan backup names its program and catalog edition

- A downloaded backup now has `catalogKey` and `edition`. The edition is the catalog year, for example `2026-2027`, not the snapshot date.
- Restore refuses a backup of another program and names that program. The plan stays as it was.
- A backup of another edition, or with no edition, restores with a warning toast that keeps Undo. A file from before #77 restores with a warning to check the program.
- Restore checks `catalogKey` and `edition` like each plan field. Browser storage did not change.
- Tests: `tests/plan.test.ts` (6 new) and `tests/plan-backup-restore.test.ts` (4 new, real provider, shell and panel on the fake DOM).
- Record: `docs/reviews/2026-12-24-issue77-verification.md`.
