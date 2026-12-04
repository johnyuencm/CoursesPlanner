---
pr: 164
seat: user_advocate
reviewed_head_sha: b3fa5a2f92bc1f6ec6d8da694ede4c928c78e149
base: master (5feabe7)
verdict: PASS
---

# PR #164 user advocate review: npm-minor-patch group (12 updates)

Verdict: **PASS**. The student sees no functional regression. Two icons have a new drawing. One new screen-reader announcer appears. No high or medium findings.

## Method (live, production runtime)

```mermaid
flowchart LR
  M[master 5feabe7<br/>vite build] --> WM[wrangler dev :3265]
  P[PR b3fa5a2<br/>vite build] --> WP[wrangler dev :3264]
  WM --> PW[Playwright chromium<br/>390 px and 1280 px]
  WP --> PW
  PW --> C[compare: status, icons, DOM boxes,<br/>pixels, console, focus, planner flow]
```

- I served both builds with `wrangler dev --config dist/server/wrangler.json`. This is the production runtime (vinext on workerd).
- Pages: `/`, program overview, `/courses`, `/courses/cs-5010`, `/explore` (graph), `/pathways`, `/planner`. Program: `northeastern/computer-science-mscs-sea-8b0d00dbda`.
- Per page I recorded: HTTP status, lucide SVG count and names, empty or zero-width icons, the first 400 element boxes, document height, horizontal scroll, and console errors and warnings.
- I compared full-page screenshots pixel by pixel (PIL). The screenshots are in the session scratchpad. They are not committed.
- Planner flow: add a semester, open "Add course", pick the first course, "Add to semester", check the live announcement, then Escape on the dialog. I also tried a keyboard drag and a Tab walk on `/courses`.
- The app has no dark mode (no `prefers-color-scheme` or theme toggle in `app/globals.css`). I did not test dark mode.

## Results

| Page (390 and 1280) | Status | Icons M -> PR | Layout boxes changed | Doc height | H-scroll | Console errors | Pixel diff |
| --- | --- | --- | --- | --- | --- | --- | --- |
| home | 200 / 200 | 0 -> 0 | 0 (plus announcer) | same | no | 0 / 0 | identical |
| overview | 200 / 200 | 15 -> 15 | 0 (plus announcer) | same | no | 0 / 0 | 26 px (footer icon) |
| courses | 200 / 200 | 71 -> 71 | 0 | same | no | 0 / 0 | 26 px (footer icon) |
| course detail | 200 / 200 | 9 -> 9 | 0 (plus announcer) | same | no | 0 / 0 | 26 px (footer icon) |
| explore graph | 200 / 200 | 35 -> 35 | 0 | same | no | 0 / 0 | 26 px (footer icon) |
| pathways | 200 / 200 | 24 -> 24 | 0 (plus announcer) | same | no | 0 / 0 | 26 px (footer icon) |
| planner | 200 / 200 | 54 -> 54 | 0 | same | no | 0 / 0 | 171 px (route icon + footer icon) |

Planner flow, both builds, both widths: identical result.

| Step | Master | PR |
| --- | --- | --- |
| Dialog opens, focus on "Close dialog" | yes | yes |
| Add course closes dialog, 1 item in plan | yes | yes |
| Live text | "CS 5010 added to Fall 2026. Corequisite not met — add CS 5011 to Fall 2026. Open Plan to apply a fix." | same |
| Escape closes dialog | yes | yes |
| Tab order on `/courses` (Skip to content, nav links, search) | same | same |

## Findings

### low-1: Two lucide icons have a new drawing

- `lucide-react` 1.55 -> 1.84 redraws `Route` and `CircleQuestionMark` (`HelpCircle`).
- `Route` ("Critical path" heading on the planner) is now mirrored: the top circle moves left.
- `CircleQuestionMark` (footer "Understand what every course unlocks") has a slightly different question-mark curve.
- Both stay clear at 16 px. The meaning does not change. No action is necessary.
- Evidence: SVG `innerHTML` diff on `/planner`, and a 4x crop compare of both builds.

### low-2: Two icon CSS class names change

- `CircleAlert` now renders `class="lucide-circle-exclamation-point"` (was `lucide-circle-alert`).
- `TriangleAlert` now renders `lucide-triangle-exclamation-point` (was `lucide-triangle-alert`).
- The SVG paths are byte-identical. No file in `app/`, `components/` or `tests/` selects a `lucide-*` class. So nothing breaks now.
- Risk: a future CSS rule or test that targets the old class name would silently match nothing.

### low-3 (positive): vinext 1.4.7 adds a route announcer

- PR pages have a `<next-route-announcer>` element. Its shadow root holds `aria-live="assertive" role="alert"`, visually hidden (1x1 px, clipped).
- Master has no such element. This gives screen-reader users a page-change announcement on client navigation.
- It is 0x0 and does not move layout. I did not test it with a real screen reader. The app also has its own `aria-live` region. On client navigation, a screen reader can hear both. I did not confirm a double announcement.

### Not a regression (same on both builds)

- At 390 px one `ShieldCheck` icon is zero-width on every program page. It is inside a hidden element. Master is the same.
- My scripted keyboard drag (Space, arrows, Space on the drag handle) did not move the course in either build. `@dnd-kit` is not in this PR. The result is the same on master, so it is not caused by this PR. I did not do a real pointer drag.
- The search input on `/courses` shows `outline: none` on focus in both builds. The wrapper can draw the ring. I did not check that further.

## Interaction design (Shneiderman), delta only

The PR changes no product code. Each rule has the same behavior as on master:

- Consistency: same components, same icons except low-1. Unchanged.
- Shortcuts for frequent users: Tab order and Escape behavior identical.
- Informative feedback: the planner live text is identical. low-3 adds route feedback.
- Closure: "Add to semester" closes the dialog and announces. Unchanged.
- Simple error handling: the corequisite warning text is identical.
- Easy reversal: Remove and Reset buttons render with their icons. Unchanged.
- Internal locus of control: no new prompt or auto action.
- Short-term memory load: no layout change, document heights identical.
- Clarity, hierarchy, accessibility: no contrast or spacing change (Tailwind 4.3.5 gives zero box changes). No information by color alone is added.

## App UI mechanics

- This PR changes no screen code. I did not run `stress-walk.mjs`. The before/after walk above covers the changed risk (dependency output).
- N2, N3, L1, D1, A2: the same behavior on both builds for the flows I walked. No FAIL.
