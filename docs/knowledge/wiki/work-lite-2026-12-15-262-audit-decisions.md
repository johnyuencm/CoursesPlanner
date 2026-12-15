# work-lite 2026-12-15: harness#262 npm audit decisions for CoursesPlanner

- **Goal:** answer johnyuencm/harness#262 in CoursesPlanner: decide each npm audit advisory, fix what is safe, and write the decisions down.
- **Shipped:** branch `claude/262-audit-decisions`.
  - `package-lock.json`: terser 5.51.2 to 5.51.4.
  - `docs/security/audit-decisions.md`: one row per advisory (ws fixed by Dependabot; terser upgraded; fflate and css-what accepted as build only), owner items, and a 6-step recheck.
  - `AGENTS.md` "Security advisories" section; `docs/README.md` index line.
- **Verify:** `npm test` 447/447. Audit 10 moderate to 9 moderate, 0 high. A grep of 14 package strings in `dist/server` finds 0.
- **Review:** TL+PM PASS-WITH-NITS at `84fa749`. UA PASS-WITH-NITS at `176a41e`. Fix round `44a3e7c` (recheck fail path, owner items, #242 link). Fix review PASS-WITH-NITS at `44a3e7c` (4 medium, 3 low).
  - Records: `docs/reviews/2026-12-15-issue262-*.md`.
- **Leftovers:** #242 (recheck on 2027-01-05; fix-review items in comment 7747094949). harness#385 (owner adds the weekly check to the security routine). The owner confirms the css-what acceptance.
