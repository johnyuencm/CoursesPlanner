---
reviewed_head_sha: 192d05a0ec617c9b30a2230bb2471e03f7149537
---
# User advocate review: PR #159 (Closes #138)

**Verdict: PASS.** No high finding. No medium finding. Three low findings.

Seat: user_advocate (last seat). Code head: `910f790`. Review head: `192d05a`.

## User and job

The user is a Northeastern MSCS student or applicant. The user opens the Paths page of a Map-tier program.
The job: understand what the app can tell them, and do not trust it as a degree audit.

## What I ran

- `npm run build` in `.worktrees/seat-159-ua` at `192d05a`: exit 0.
- `npx wrangler dev --config dist/server/wrangler.json --port 3159`: production runtime, HTTP 200 on the Paths route.
- Playwright Chromium walk: 3 programs x 2 widths (390x844 and 1280x900).
  - Map tier: MSCS Boston (`computer-science-mscs-976b977119`), MSCS Align (`computer-science-mscs-align-a4f8db6b17`).
  - Audit tier: MSCS Seattle (`computer-science-mscs-sea-8b0d00dbda`).
- Slow-load walk: every `/api/**` request delayed 4 s. Text sampled every 300 ms for 9 s.
- `stress-walk.mjs` (designing-ux-mechanics) against the Boston Paths page.
- Server stopped after the walk (`curl :3159` returns `000`). Seat worktree is clean (only the `node_modules` link).

## 1. Text on the live page

```
                Map tier (Boston, Align)                     Audit tier (Seattle)
Banner   "...never change your official degree         "...never change your official core,
          requirements. Confirm course fit and           breadth, elective, or credit audit.
          availability with your advisor."               Confirm ... with your advisor."
Card H3  "Degree rules"                                 "Validation"
Card     "...The planner gives no degree audit for      "...Graduation status still comes only
          this program, so graduation status comes       from the modeled catalog audit."
          only from your official university audit.
          Ask your advisor how to get it."
Closing  "Check degree rules in the official catalog."  "Degree validation stays grounded in
                                                         official catalog rules."
Footer   "A planning companion, not an official degree audit."   (same on both tiers)
```

- On the Map tier, every line of body text that has "audit" was listed. Only two lines have it: the card and the footer. Both say that there is no audit. No visible text promises an audit.
- The text is true, plain and consistent between the banner, the card and the closing line.
- The next step is clear: the card names who to ask ("your advisor") and what to get ("your official university audit").
- The Audit-tier text is unchanged. This is correct, because Seattle has a modeled audit.
- No tier flash: with a 4 s catalog delay, the page shows no banner or card text until the catalog loads. Then it shows the correct tier text. Seattle never showed Map text. Boston never showed Audit text.
- No page errors on any of the 6 walks.

## 2. Footer line (phase 1 L1)

The footer says "A planning companion, not an official degree audit."
From the student's view, this agrees with the new card ("The planner gives no degree audit for this program").
It is not a contradiction. The two lines repeat one fact in different words.
Severity: **low** (see L-1). No change is necessary for #138.

## 3. Layout at 390 px

| Check | Boston 390 | Boston 1280 | Seattle 390 | Align 390 |
|---|---|---|---|---|
| Horizontal page overflow (`scrollWidth - innerWidth`) | 0 | 0 | 0 | 0 |
| Banner `scrollWidth` vs `clientWidth` | 364 / 364 | 962 / 962 | 364 / 364 | 364 / 364 |
| Card `scrollWidth` vs `clientWidth` | 364 / 364 | 318 / 318 | 364 / 364 | 364 / 364 |
| Banner height | 122 px | 66 px | 122 px | 122 px |

- The banner text wraps to three lines at 390 px. No clipping. The screenshot shows clean wrapping.
- Focus order: the banner and the card have no focusable element. The PR adds no control. Focus order is unchanged.
- Heading levels: the card keeps its `h3`. Only the heading text changes ("Validation" to "Degree rules" on the Map tier).
- Contrast of banner body text: `rgb(79,88,102)` on `rgb(243,244,247)`, about 6.6:1. This passes WCAG AA for 12 px text.

## stress-walk.mjs result (Boston Paths page)

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Paths Map tier (Boston) | PASS | 0 press(es) |
| D1 | No empty state before the first answer | Paths Map tier | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Paths Map tier | FAIL | CLS 0.558 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

The M1 FAIL is not from this PR. The diff changes only string content inside existing elements. It adds no element and no box. The shift comes from the whole Paths body that renders when the catalog loads. I did not rebuild `master` to measure the base CLS. See L-3.

Manual checklist items: this PR changes text only. It changes no navigation, layer, send, undo or live-data mechanic.
L2-L4, D2, D4, D5, A3-A6, M2-M5, N4-N6: NOT TESTED. Reason: the diff does not touch these mechanics.
No FAIL on N2, N3, L1, D1 or A2 (N3 and A2 not exercised; the diff has no back control and no send action).

## Shneiderman notes (text surface)

- Consistency: the banner, card and closing line use one tier flag. The three lines agree on each tier.
- Shortcuts: not applicable. No new control.
- Informative feedback: the card tells the student what the planner cannot do.
- Closure: the card ends on one action ("Ask your advisor how to get it").
- Simple error handling: not applicable. No new input.
- Easy reversal: not applicable. Text only.
- Internal locus of control: the student gets a clear owner for the audit (the advisor).
- Short-term memory load: low. Each line is one or two short sentences.
- Information by color alone: no. The tier difference is in words.

## Findings

### L-1 (low): footer and per-path disclaimers repeat "not an official degree audit"

- Evidence: `components/app-shell.tsx:110`. Live footer text on Boston at 390 and 1280 px.
- Student view: the line agrees with the new card. It does not contradict it. It is a small repetition on the Map tier.
- The PR body already asks the owner to decide. I agree that no change is needed for #138.

### L-2 (low): the closing line names "the official catalog" but gives no link there

- Evidence: `components/pathways-workspace.tsx:181`. Map-tier closing text "Check degree rules in the official catalog."
- The "Official catalog" link exists, but it is inside the header `details` panel (`components/app-shell.tsx:100`). On 390 px the student must find and open that panel.
- The student can still complete the job: the card gives the advisor as the next step.

### L-3 (low, pre-existing): layout shift when the catalog loads on Paths

- Evidence: `stress-walk.mjs` M1, CLS 0.558 on the Boston Paths page.
- Not caused by this PR (text-only diff). Not a #138 item. Record only.

## Problem solved?

Yes. The Map-tier Paths page no longer says "credit audit" or "modeled catalog audit". It now says that the planner gives no degree audit, and it tells the student who to ask. The Audit tier keeps true text.
