# 2026-12-06 weekly tidy

This note records doc fixes only.

- [`docs/README.md`](../../README.md) is the doc index. The root README links it.
- [`docs/deploy.md`](../../deploy.md) names vinext 1.4.7 and `@vinext/cloudflare` 1.5.0. Those pins are in `package.json`.
- The current build diagram says vinext prerenders published pages. The 2026-11-12 size note still records 387 routes for five programs.
- [`docs/ia.md`](../../ia.md) matches `worker.ts`. An unknown program path returns the static 404 in `lib/not-found.ts`. A miss such as `/nothing` renders `app/global-not-found.tsx`.
- [`docs/acceptance-checklist.md`](../../acceptance-checklist.md) uses the program routes. `/` is the picker.
- [`docs/JOURNAL.md`](../../JOURNAL.md) links the entries in this folder.
- The wiki index is newest first. Each row links its page file.
- Proof scripts under `docs/reviews/` stay in place. Verification notes cite them.

Record of the 21:00 merge: [`2026-12-06-merge-run-2100.md`](2026-12-06-merge-run-2100.md).
