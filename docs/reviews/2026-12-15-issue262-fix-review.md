---
reviewed_head_sha: 44a3e7cad36e668553e79f6578660620dbf63125
---
# Issue 262 fix review: docs fix round

- Diff: `901c6d2..44a3e7c`, file `docs/security/audit-decisions.md`.
- Input: [user_advocate review](2026-12-15-issue262-user_advocate.md).
- Checks: anchors, link targets, the `npm audit fix --force` claim, recheck steps, ASD-STE100 style.

## Verdict

**PASS-WITH-NITS.** All six user_advocate findings are answered. No broken anchor. No false claim found. Three risks remain in the recheck steps. Fix the step 3 and step 4 risks before the next recheck.

## Anchors and links

- `#why-css-what-stays`, `#why-fflate-stays`, `#recheck`, `#evidence` and `#vinext-advisories` match the headings at lines 37, 28, 110, 47 and 87.
- `CoursesPlanner#242` exists, is open, and its body names 2027-01-05.
- `harness#385` exists and is open. Its body says the routine check covered the first page only. Line 106 matches that.
- The `npm audit fix --force` claim is true. A dry-run (`npm audit fix --force --dry-run --omit=dev`, no write) offers `vinext@0.2.1` and `cheerio@0.22.0`.

## Findings

docs/security/audit-decisions.md:20: 🟡 risk: the css-what row says "Accepted", but line 8 lists the same acceptance as an open owner item. The owner cannot tell if it is decided. Use one status, for example "Accepted by agent 2026-12-15, owner to confirm".
docs/security/audit-decisions.md:114: 🟡 risk: #242 is open and names 2027-01-05, but nothing fires on that date. An issue only helps if someone works it. Owner to decide on a dated reminder.
docs/security/audit-decisions.md:117: 🔵 nit: step 2 names no command. Add `npm audit fix` (no `--force`) so the step can run as written.
docs/security/audit-decisions.md:117: 🔵 nit: the dry-run also changes `css-what` 6.2.2 to 2.1.3 and `css-select` 5.2.2 to 1.2.0. The `vinext` and `cheerio` claim stays true. Add the `css-what` downgrade for a full picture.
docs/security/audit-decisions.md:118: 🟡 risk: step 3 gates acceptance on the `dist/server` check, which step 4 runs later. Step 4 also says to add new names to the loop first. An agent reading in order cannot run the gate. Move the build and loop before the accept decision.
docs/security/audit-decisions.md:119: 🔵 nit: the accept line is 27 words. Procedural max is 20. Split it into two sentences.
docs/security/audit-decisions.md:121: 🟡 risk: a zero count for a package name is weak proof. Bundles often drop package names. Line 58 needed a GUID string for `ws`. An agent can accept a production package on a false zero. Require a positive control per new name (the name found in `node_modules/<pkg>`) before a zero counts.

## Coverage of user_advocate findings

- F1 (recheck fail path): answered at lines 118-122. Residual risk at lines 118 and 121.
- F2 (date trigger has no reminder): partly answered. Line 114 links #242. Residual risk at line 114.
- F3 (two trigger lists): answered at lines 7 and 112.
- F4 (`npm audit fix --force`): answered at line 117.
- F5 (owner items scattered, harness#385 not linked): answered at lines 8 and 106.
- F6 (overclaim on scheduled tasks): answered at line 106. Matches harness#385.

totals: 0🔴 4🟡 3🔵
