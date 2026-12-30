| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Add course dialog | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | Add course dialog, CY 5200 selected | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | Courses explorer | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Plan check rail (catalog) | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Plan check rail (catalog) | PASS | CLS 0.056 |
| D1 | No empty state before the first answer | Courses explorer (catalog) | FAIL | ".empty-state" visible while loading ([shot](/tmp/claude-0/-home-user-workspace/39fd4301-a6c9-597f-b9e7-77c9f568c064/scratchpad/seat-330-ua/artifacts/reviews/logs-330-ua/stress-walk/D1-Courses_explorer_catalog_.png)) |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Courses explorer (catalog) | PASS | CLS 0.000 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

7 PASS, 1 FAIL. Manual items in checklist.md (L2–L4, D2, D4, D5, A3–A6, M2–M5, N4–N6) are NOT TESTED by this script.
