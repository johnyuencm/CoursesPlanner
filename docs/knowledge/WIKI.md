# CoursesPlanner run-record schema

This wiki records verified implementation decisions and operational facts.

- `wiki/`: run pages, `index.md` and the append-only `log.md`.
- Review files stay in `docs/reviews/`. Run notes stay in `artifacts/`.
- Use lowercase hyphenated filenames. The index links each page file. A run page may also use `[[page-name]]` for a cross-reference.
- Each run page records Goal, Shipped, Verify, Review, Architecture and Leftovers, with source paths.
- Read this schema, the index and recent log entries before you add a page. Update the index. Append one dated log line. Name unverified claims.

User instruction, 2026-09-11: always perform implementation in a new Git worktree. Preserve the original workspace and its existing edits.
