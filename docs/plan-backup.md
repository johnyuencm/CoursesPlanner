# Plan backups

Use **Download backup** in Build My Plan to save the current in-memory plan as a version-1 JSON file when browser storage is healthy. This is separate from the “Saved on this device” indicator.

The file also names its program and its catalog edition (#77). `catalogKey` is the catalog key of the program. `edition` is the catalog year of the rules, for example `2026-2027`. While the catalog is not loaded, the file has no `edition`.

When saving is **blocked** because the stored plan is unreadable, Download does not export the empty on-screen fallback. It either saves a recovery copy of the raw stored value (`course-plan-storage-recovery.txt`) with a warning, or refuses if that value is unavailable.

Use **Restore backup** to select a JSON backup. The planner validates the file, then replaces the local plan with no confirm step. The restore toast has **Undo**, which puts the earlier plan back. A cancelled file dialog, an invalid file, a file larger than 1 MB, and a storage write failure leave the current plan unchanged.

When the catalog is unavailable, the semester board is hidden. Restore stays disabled until the current plan summary is visible and you explicitly acknowledge replacing it.

Backups preserve completed courses and credits, waivers, every semester (including empty and co-op semesters), and course codes that are not in the current catalog. Restoring a backup writes it to browser storage before it replaces the plan visible in the app.

## Program and catalog edition (#77)

A restore compares the program first, then the edition:

```mermaid
flowchart TD
  F[Backup file] --> K{catalogKey}
  K -- "bad value" --> X["Refuse: Invalid saved plan at plan.catalogKey"]
  K -- "another program" --> R["Refuse: the message names that program"]
  K -- "missing: a file from before #77" --> L["Restore with a warning: check the program"]
  K -- "this program" --> E{edition}
  E -- "bad value" --> Y["Refuse: Invalid saved plan at plan.edition"]
  E -- "same, or this catalog is not loaded" --> OK[Restore]
  E -- "other, or missing" --> W["Restore with a warning: some rules may have changed"]
```

- A refusal shows in the backup panel. The plan stays as it was.
- A warning shows in the restore toast, with the warning style. The toast keeps **Undo**.
- Each restore also checks every plan field. A bad field refuses the file.
- Before #77, a backup had only the plan. Since #69, that plan can be of any program, so the restore asks you to check it.
- While the catalog of this program is not loaded, the restore cannot compare editions. It still compares the program.
- The edition is the catalog year, not the snapshot date. A new crawl in the same catalog year does not cause a warning.
- The `edition` of the snapshot manifest (`docs/deploy.md`) is the snapshot date. It is a different value.
