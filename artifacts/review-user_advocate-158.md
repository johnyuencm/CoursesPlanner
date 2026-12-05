---
reviewed_head_sha: 467031e1261c53a4fd703843b8487009ad38a8fa
---

# User-advocate review, PR #158 (Refs #110: static 404 for unknown program and course paths)

Verdict: **PASS**. No high finding. No medium finding. Five low findings. Three of them are pre-existing and not caused by this PR.

Seat: user_advocate, last seat, after TL+PM round 1 (`artifacts/review-tech_lead-project_manager-158.md`) and round 2 (`artifacts/review-tech_lead-project_manager-158-r2.md`).

## What I ran (live)

```
npm run build  (exit 0, worktree seat-158-ua at 467031e)
  -> npx wrangler dev --config dist/server/wrangler.json --port 3258
  -> curl status/header checks
  -> Playwright Chromium: 390x844 and 1280x800, light and dark color scheme
  -> stress-walk.mjs (designing-ux-mechanics), 3 configs
  -> CDP cache check (fromDiskCache)
  -> server stopped; `pgrep -af seat-158-ua` and `pgrep -af 3258` return nothing
```

I did not deploy. I did not measure live CPU. No Cloudflare credentials exist in this session.

## 1. Static 404 compared with the app 404 (`/nothing`)

| Item | Static 404 (unknown course, `/zz/yy`, `/northeastern/no-such-program`, `<program>/pathways/zz`) | `/nothing` (`global-not-found`) | Same? |
| --- | --- | --- | --- |
| HTTP status | 404, 532 bytes | 404, 6,694 bytes | yes |
| Words | "Page not found" / "This page does not exist in the course map." / "Pick a college and program" | same | yes |
| Way back | `<a href="/">`, picker page | same | yes |
| `<title>` | `Page not found · Course Map` | same | yes |
| `lang` | `en` | `en` | yes |
| Favicon links | `/icon.svg`, `/favicon.ico` | same | yes |
| `noindex` | yes | yes | yes |
| Font | Times New Roman (browser default), 16 px | system sans, 14.5 px | **no** |
| Background, text color | white, black | `#f4f5f7`, `#1b2433` | **no** |
| Link look | blue, underlined | text color, no underline | **no** |
| Focus ring on Tab | browser default `auto 1px` | app `solid 2px` | **no** |
| Dark scheme | light only (no change) | light only (`color-scheme: light`) | yes |
| Horizontal scroll at 390 px | none | none | yes |
| Cache-Control | `public, max-age=300` | `private, no-cache, no-store, max-age=0, must-revalidate` | **no** (see 2) |

Keyboard: Tab puts focus on "Pick a college and program" on all pages. Enter opens `/` ("Course Map · Pick your college and program"). Browser back returns to the 404 in 1 press.

Text clarity: the words say what happened (no page) and what to do (pick a college and program). This is sufficient for a student. It does not say why (a course renamed or removed). This is the same as before.

Screenshots (scratch only, not committed): `m-light-course.png` shows the serif page; `m-light-nothing.png` shows the styled page. The student sees two different looks only when they compare the two kinds of 404. Each page alone does its job.

### stress-walk.mjs result

Config: home = the 404 page, screen = the picker after a click on `a[href='/']`. One run for each 404 kind.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | 404 course -> way back link | PASS | 1 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |
| N2 | Back (system) reaches home within 2 presses | 404 program -> way back link | PASS | 1 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |
| N2 | Back (system) reaches home within 2 presses | 404 nothing -> way back link | PASS | 1 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

6 PASS, 0 FAIL.

### checklist.md manual items

The changed surface is one static page with one link. It has no layers, no lists, no sends.

| Item | Result | Reason |
|---|---|---|
| N1 back lands on the screen you came from | PASS | back from picker returns to the 404 (stress-walk, manual) |
| N2 home within 2 back presses | PASS | table above |
| N3 finished flow leaves history | NOT TESTED | no flow on this page |
| N4 deep link has home under it | PASS | the 404 is a deep link; one click on the link reaches `/` |
| N5 scroll and focus return after back | NOT TESTED | page has no scroll and no list |
| N6 reload restores the same screen | PASS | reload gives the same 404 (from network, see 2) |
| L1-L4 layers | NOT TESTED | no layer on this page; L1 automatic PASS |
| D1-D5 data states | NOT TESTED | no data load on this page |
| A1-A6 actions | NOT TESTED | no send action; only one plain link |

No FAIL on N2, N3, L1, D1 or A2.

## 2. `cache-control: public, max-age=300` from the student view

Test (Chromium, CDP `fromDiskCache`):

```
open 404 URL          -> network
go to "/", click link -> disk-cache   (stale 404 possible here)
reload                -> network      (reload recovers)
back                  -> disk-cache
```

Effect: a student opens a course link, gets a 404, the owner deploys a new snapshot that adds the course. For up to 5 minutes, a link click or back in that browser shows the old 404. A reload gets the new page. Course pages change only with a deploy, so this case is rare.

Honesty: `docs/deploy.md` says "a browser can show a stale 404 for 5 minutes after a deploy adds that page". The PR body says the same. This is honest and correct.

## 3. Owner step (deploy and 40 warm `wrangler tail` rounds)

`docs/deploy.md` gives: deploy command (`npm run deploy`, line 80), wait 5 minutes, tail command, a 40-round curl loop with a fixed user agent, a Node script that prints p50/p90/max/over-10-ms for each route, the Worker version command, and the pass numbers (unknown-course 404 p50 6 ms or lower, course page p50 4 ms or lower). The owner can do it with no guess. The loop uses unique paths (`zz-9101` to `zz-9140`) and curl has no cache, so `max-age=300` does not change the numbers.

## Findings

| Sev | Finding | Evidence |
|---|---|---|
| low | The static 404 looks different from `/nothing`: serif font, white background, default blue link, thin focus ring. Words, title, favicon and way back are the same. A student sees it only if they compare. Documented in `docs/deploy.md` ("inline style only"). | `lib/not-found.ts:5`; Playwright computed styles above |
| low | `public` lets a shared cache (for example a campus proxy) also keep the 404 for 5 minutes. The doc names only "a browser". The doc also does not say that a reload clears it. | `lib/not-found.ts:10`; `docs/deploy.md:346`; CDP check above |
| low | New section says "run the `wrangler tail` steps above" but does not name the heading ("Live measurement after the deploy"). The phrase "40 warm rounds" can be read as one or two runs of the loop; the old result table has a cold and a warm round. | `docs/deploy.md:348` |
| low (pre-existing) | For an unknown course inside a valid program, the only way back is `/` (picker). The student loses the program context. A link to that program's course list would save 2 clicks. Same as `global-not-found` before this PR. | `lib/not-found.ts:5`; `app/global-not-found.tsx:19` |
| low (pre-existing) | A hand-typed upper-case code (`/courses/CS-5800`) or no hyphen (`cs5800`) gives the 404, not the course. Same behavior before this PR (then via `global-not-found`). | `curl` 404 532 bytes for both |

Out of scope, pre-existing, not in this diff: on `/nothing`, the link has the body text color and no underline. Only its words show that it is a link. The static 404 is better here (blue, underlined).

## Shneiderman rules

- Consistency: same words, title, link and status as `/nothing`; the look differs (low).
- Shortcuts: not applicable; one link.
- Informative feedback: status 404 and a clear `h1`.
- Closure: the link ends the dead end.
- Simple error handling: the text says what is wrong and gives one action.
- Easy reversal: browser back works (1 press).
- Internal locus of control: no prompt, no redirect without consent.
- Short-term memory load: one sentence, one link.
- Clarity and hierarchy: one `h1`, one `main`, one link.
- Accessibility: `lang="en"`, title set, real `<a>`, keyboard reachable, default link blue `#0000ee` on white passes AA, link is underlined so it does not depend on color only.

## Job to be done

- Student (stale or mistyped link): gets a clear 404 and a way back. Job done.
- Owner (low CPU on Workers Free): the worker now returns a 532-byte string and does not call vinext for these paths. The live p50 is not measured yet. The PR says "Refs #110", so the issue stays open until the owner records the numbers. This is honest.
