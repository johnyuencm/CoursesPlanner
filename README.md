# Course Map

A local-first course map for college programs. Pick your college and program, then see what every course unlocks. The first published program is Northeastern University's Seattle MS in Computer Science.

The application is graph-first: **understand what every course unlocks**. Explore the official MSCS Seattle prerequisite map, then plan locally. It is an advising aid, not an official degree audit. Course availability in a specific semester or campus section is not included because the academic catalog does not provide that data.

Primary navigation is **Explore · Plan · Courses · Paths**. `/` is the college and program picker. The picker, the route redirects and the slim Overview are documented in [`docs/ia.md`](docs/ia.md).

## Deployment

Production is the Cloudflare Worker `coursesplanner` (Workers Free plan) at [https://coursesplanner.johnyc.com](https://coursesplanner.johnyc.com). It is built with [vinext](https://github.com/cloudflare/vinext), the Vite version of the Next.js API. The production Git branch is `master` (not `main`). GitHub Actions runs typecheck, tests, and a production build on pull requests and on `master`. Deploy is manual: `npm run deploy`. Operator notes, CPU numbers and rollback are in [`docs/deploy.md`](docs/deploy.md). The doc index is [`docs/README.md`](docs/README.md).

## What the application includes

- **Program picker** (`/`): search colleges and programs. Each published program shows its tier (Audit or Map) and catalog year. Other colleges in the directory show "Not supported yet". The last program that you opened is the first item.

Each program has its own pages under `/<universityId>/<programId>/` (the catalog key). MSCS Seattle is at `/northeastern/computer-science-mscs-sea-8b0d00dbda`. In this list, `<program>` is that path. See [Routes](#routes).

- **Explore** (`<program>/explore`) — the default workspace. The official MSCS Seattle prerequisite map, with neighborhood zoom, upstream/downstream emphasis, an accessible relationship table, and a selector for other universities' ready roadmaps.
- **Slim Overview** (`<program>`) — credits, target, critical prereq, next unlock, and a CTA into the map. Not a degree-audit dashboard.
- **Courses** with search, requirement, breadth, credit, prerequisite, eligibility, and topic filters.
- **Plan** with academic and internship/co-op terms, drag-and-drop, keyboard drag controls, and native move menus.
- **Live validation** for prerequisites, corequisites, credits, core, breadth diversity, and electives.
- **Next-course view** on Plan that reports prerequisite eligibility separately from actual course offerings.
- **Paths** — persona targets (“What are you trying to become?”) with curated course sets. CORE, RECOMMENDED, and dependency-critical ★ courses overlay the Explore map. Pathways never change degree requirements.
- **Local persistence** in browser LocalStorage. No account, authentication service, or database is required.

## Routes

Every page is under the catalog key of its program. The URL selects the catalog.

| Page | Path |
| --- | --- |
| College and program picker | `/` |
| Overview | `/<universityId>/<programId>` |
| Explore | `/<universityId>/<programId>/explore` |
| Plan | `/<universityId>/<programId>/planner` |
| Courses | `/<universityId>/<programId>/courses` |
| Course page | `/<universityId>/<programId>/courses/<slug>` |
| Paths | `/<universityId>/<programId>/pathways` and `.../pathways/<id>` |

- The build prerenders these pages for each published program (`CATALOGS` in `lib/catalog-key.ts`). A test checks that `data/published.json` lists the same keys.
- `/` is the picker (#72). It is prerendered at build time from `CATALOGS` and `catalog-service/universities.json`. Search runs in the browser.
- Old top-level URLs answer `308` to the same page of the default program. The query string stays. An old URL with a trailing slash (`/courses/`) also takes one hop: `worker.ts` sends it with `legacyDestination`.
- Descriptions and the sidebar name the college and program from the snapshot (`Catalog.university`, `Catalog.program`). Titles use the short name from the snapshot (`Catalog.shortName`, for example "NEU MSCS Seattle"). The product name is "Course Map". A test in `tests/ia.test.ts` fails when `app/` or `components/` has a hardcoded "NEU MSCS" or "Northeastern" string.
- At least 90% of the sitemap titles have 60 characters or less, and course page descriptions have 160 or less. A long course title is clipped after a whole word ("…"). `tests/sitemap-metadata.test.ts` checks the length and uniqueness of every sitemap title.
- The icons are `public/icon.svg` and `public/favicon.ico`. Static assets answer them; the Worker does not run (`cloudflare.config.ts` `runWorkerFirst`).
- An unknown program or course gets a small static `404` page. `worker.ts` answers it with the string in `lib/not-found.ts` and does not call vinext. Other route misses render `app/global-not-found.tsx`.
- The page tier comes from the catalog. A Map-tier program gets map, courses and plan checks, but no degree audit.
- Route helpers: `lib/routes.ts` (`programRoutes`, `legacyRedirects`, `legacyDestination`) and `lib/program-page.ts` (`readProgram`, `programName`).

## Catalog source inspection

Source behavior was inspected before implementation. Detailed findings are in [`docs/catalog-inspection.md`](docs/catalog-inspection.md).

Current source facts:

- Program: [Computer Science, MSCS—Seattle](https://catalog.northeastern.edu/graduate/computer-information-science/computer-science/computer-science-mscs-sea/#programrequirementstext)
- Catalog edition inspected: **2026–2027**
- Program requirement tables are server-rendered under `#programrequirementstextcontainer`.
- Bulk course descriptions, including prerequisite and corequisite text, are server-rendered under `/course-descriptions/<subject>/`.
- The application does not crawl catalog `/search/` routes, which Northeastern disallows in `robots.txt`.
- Breadth categories are parsed from their table headings and positional course rows. They are not inferred from course numbers.
- Semester offerings and Seattle-specific sections are not present in these sources. The application never infers them.

The inspected degree rules are 32 semester hours, three named core courses (including zero-credit CS 5011), three breadth courses across at least two of three areas, 12 breadth credits, and 12 elective credits. Runtime UI values come from normalized catalog data rather than duplicated UI constants.

## Architecture

```text
Official catalog pages (HTTPS allowlist per source)
        |
        | catalog-service (poll + explicit refresh)
        v
catalog-service/sources/*.json ----> adapter (parser)
        |
        v
data/catalogs/<id>/*.json
data/catalog.json  (default program snapshot)
        ^
        | GET reads disk only
app/api/catalog ---- POST prefers catalog-service, else in-process refresh
        v
AppProvider --------> pages and dialogs
                          |
                          v
                   LocalStorage plan
                          |
                          v
                   lib/validation.ts
```

The crawler is an independent Node service. It does not import Next.js. The web app never scrapes on page load. `GET /api/catalog` reads the validated snapshot from disk. `POST /api/catalog` asks the catalog service to refresh, and falls back to the same refresh library in-process if the service is not running.

Explore shows a roadmap selector above the graph, backed by same-origin `GET /api/roadmaps`. That route only reads validated local snapshots and never crawls or fetches remotely inside Next.js: no query returns the ordered university directory with per-university status, `?university=<id>` returns discovered programs, and `?university=<id>&program=<id>` returns one ready roadmap. Selecting a ready program switches the graph to that program's course set and metadata while the current program stays the default; a reset button restores it. `/map` still redirects to Explore.

### Production vs local

Production is a Cloudflare Worker. It has no project filesystem. It serves only the published snapshots that the build copies to static assets (see [Published snapshots](docs/deploy.md#published-snapshots)). The crawler half of the architecture does not exist there. The UI checks what the server can do instead of assuming:

| Feature | Local (`npm run dev` + `npm run catalog:serve`) | Production (Cloudflare Worker) |
| --- | --- | --- |
| Browse the Northeastern catalog | Yes (committed snapshot under `data/`) | Yes |
| Refresh catalog control | Shown only when the POST would be authorized (development, or a configured token) | Hidden: `GET /api/catalog` reports `refreshAvailable: false` |
| Other-university roadmap selector | Shown once a supported university has at least one ready program, even while the rest of its crawl is still queued (after `npm run catalog:refresh -- --crawl-roadmaps` writes `data/catalogs/`); only ready programs can be opened | Yes. Five published Northeastern roadmaps make that university selectable. Other universities stay hidden until their roadmap files are tracked (named in `.gitignore`) and their keys are in `data/published.json`. |
| `POST /api/catalog` | Yes (development or token) | 401: no `CATALOG_REFRESH_TOKEN` is set, and the in-process fallback is off outside development |

### Adding another program or university

1. Inspect the official catalog the same way Northeastern was inspected. Do not invent requirements, and do not crawl `robots.txt` disallowed paths.
2. Copy `catalog-service/sources/.example.json` to `catalog-service/sources/<id>.json`.
3. Fill in HTTPS program and bulk-subject URLs, allowlisted origins, and poll settings. Leave `"enabled": false` until the parser output is validated.
4. For a CourseLeaf catalog, add a config file. See [Add a CourseLeaf college](docs/add-courseleaf-college.md). `northeastern-acalog` is an alias of `courseleaf-northeastern`. For another platform, add an adapter in `catalog-service/adapters.ts` and point the source JSON at it.
5. Refresh one source with `npm run catalog:refresh -- --id=<id> --force`, then enable polling.

The service does not fetch a second live university until that source file exists and is enabled. `catalog-service/universities.json` is the ordered 20-US / 20-world directory and `/universities` listing; enabled directory rows still need a matching source file and crawl config before refresh.

Known limit: the saved plan keys courses by course code only (`StudentPlan` holds bare codes, not catalog ids). Switching to a foreign roadmap therefore keeps the Northeastern plan out of the graph (the `overrideActive` flag), and any future plan that spans two catalogs would collide on shared codes. This is why the roadmap view is read-only against the plan.

### Prerequisite roadmap crawling

`catalog-service/universities.json` orders 20 US universities before 20 world universities. Only entries with `"support": "supported"`, `"enabled": true`, and a `crawl` config are fetched; metadata-only/unverified entries are listed but never requested. The crawler discovers official program links, extracts each program's course codes, parses the shared bulk course pages, and writes validated prerequisite roadmaps under `data/catalogs/<university-id>/` (`programs.json`, `roadmaps/<program-id>.json`, `reports/<program-id>.json`, `.roadmap-crawl-status.json`). The report is the parse report of one program: course count, unknown clauses, warnings and tier. Runs are bounded and resume from persisted state.

Production serves only the programs in [`data/published.json`](data/published.json). This file is the allowlist of catalog keys (`<university-id>/<program-id>`). To publish a ready roadmap, commit its files and add its key. To unpublish a program, remove its key. Also add or remove the same key in `CATALOGS` (`lib/catalog-key.ts`): the program pages come from `CATALOGS`, and a test fails when the two lists differ. `npm run build` fails when a listed roadmap is missing, invalid or not ready. See [Published snapshots](docs/deploy.md#published-snapshots).

```bash
npm run catalog:refresh -- --list-universities            # ordered directory with per-university status
npm run catalog:refresh -- --crawl-roadmaps --limit=5     # advance the persisted queue by up to 5 steps
npm run catalog:refresh -- --crawl-roadmaps --limit=5 --university=northeastern
npm run catalog:refresh -- --list-programs --university=northeastern
npm run catalog:refresh -- --roadmap=<program-id> --university=northeastern
```

`--list-universities` exits 0 when the `programs.json` of a university is lost or invalid. That university is an "error" entry with a short reason. The file path goes to stderr (#186). See [Published snapshots](docs/deploy.md#published-snapshots).

Never run an unbounded crawl: `--crawl-roadmaps` requires `--limit=<1..100>`. `--retry-errors` requeues programs that previously failed. Roadmaps never fabricate `DegreeRequirement` fields; programs with no course-based requirements are marked `unsupported`.

### Main directories

| Path | Purpose |
| --- | --- |
| `catalog-service/` | Independent crawler, source registry, university directory, scheduler, and localhost HTTP API |
| `catalog-service/sources/` | One JSON file per program; copy `.example.json` to add another |
| `catalog-service/universities.json` | Ordered US/world university directory for listing; crawl still uses source JSON |
| `app/` | Next.js App Router pages and catalog API route |
| `components/` | Shared shell, dialogs, course cards, graph, and planner UI |
| `scraper/parser.ts` | HTML parsing and prerequisite expression parsing |
| `scraper/refresh.ts` | Compatibility re-export of the catalog-service refresh library |
| `lib/types.ts` | Catalog, course, requirement, plan, pathway, and validation models |
| `lib/catalog.ts` | Normalized catalog trust-boundary validation and disk loading |
| `lib/plan.ts` | LocalStorage plan validation and corruption recovery |
| `lib/validation.ts` | Eligibility, dependency closure, and degree-progress validation |
| `config/pathways.json` | Persona course sets of the default program (recommendation only). `lib/pathways.ts` maps each catalog key to its pathway file. A program with no file shows an empty Paths page (#73) |
| `data/raw/` | Cached official HTML and research fixtures |
| `tests/` | Parser, catalog-service, validation, and persistence tests |
| `docs/` | Doc index, operator notes, journal, wiki, specs, research and review records. Start at [`docs/README.md`](docs/README.md) |
| `.github/workflows/` | GitHub Actions CI (typecheck, tests, build; no deploy) |

## Catalog cache and refresh behavior

Page loads never scrape remote catalogs. `GET /api/catalog` with no key, or with the default key, reads `data/catalog.json` (or `CATALOG_DATA_PATH`). Another published key reads that program's tracked roadmap. The route returns `503` when the snapshot is missing or invalid. A refresh of the default catalog also writes a git-ignored copy to `data/catalogs/<id>/`. The app never reads that copy, so a stale copy cannot hide the tracked snapshot.

### Catalog key

A catalog key identifies one program: `<universityId>/<programId>`. The default catalog is Northeastern MSCS Seattle. Its key is `northeastern/computer-science-mscs-sea-8b0d00dbda`. Its old id `neu-mscs-seattle` stays a valid alias. The catalog service and `data/catalogs/<id>/` still use the old id. `lib/catalog-key.ts` holds the list of keys.

| Request | Result |
| --- | --- |
| `GET /api/catalog?key=<universityId>/<programId>` | `200` with the snapshot of that key. The body has a `key` field with the canonical key. |
| `GET /api/catalog?key=neu-mscs-seattle` | `200` with the same body. The old id is an alias. |
| `GET /api/catalog?key=<unknown>` | `404` with `{ "error": "No catalog has the key ..." }`. |
| `GET /api/catalog` (no key) | `200` with the default catalog. |

The page URL gives the catalog key (`/<universityId>/<programId>/...`). The browser sends that key as `?key=` and stores it as the remembered key (see [Planner persistence](#planner-persistence)). The route keeps one serialized body for each catalog, so a request does not serialize the catalog again.

The default source is Northeastern MSCS Seattle (`neu-mscs-seattle`). Refresh uses that source's HTTPS allowlist:

- Seattle MSCS program page
- CS bulk course descriptions
- CY bulk course descriptions when referenced
- DS bulk course descriptions when referenced
- DADS bulk course descriptions when referenced

Run the catalog service for continuous checks. It ticks once a minute and refreshes a source only when its poll interval has elapsed (six hours by default). Checks use conditional GET (`If-None-Match` / `If-Modified-Since`). A `304` keeps the current snapshot.

```bash
npm run catalog:serve
```

The service binds `127.0.0.1:8787` with `GET /health`, `GET /universities`, `GET /universities/:id/programs`, `GET /universities/:id/status`, `GET /universities/:id/roadmaps/:programId`, `GET /catalogs`, `GET /catalogs/:id`, and `POST /catalogs/:id/refresh`. Keep it running in a second terminal next to `npm run dev` if you want background updates. The Next.js app still works without it: Refresh Catalog falls back to in-process refresh.

The refresh pipeline:

1. Reads cached raw HTML and cache metadata.
2. Reuses raw sources for seven days unless refresh is forced.
3. Fetches only allowlisted official URLs, with robots.txt checks, a 15-second timeout, a 5 MB response limit, manual redirect checks, and a delay between requests.
4. Parses requirements and bulk course blocks.
5. Preserves unsupported prerequisite prose as explicit `unknown` expressions.
6. Validates the complete normalized catalog.
7. Atomically replaces raw network responses and normalized JSON only after parsing and validation succeed.
8. Falls back to an existing stale raw source when a refresh request fails. Missing optional department sources produce warnings and explicit placeholders; missing required sources still fail.

The UI's **Refresh Catalog** button calls same-origin `POST /api/catalog`. That route is for local demos: it is open only in `NODE_ENV=development` (typical `next dev`, loopback) unless `CATALOG_REFRESH_TOKEN` is set. When the token is set, POST requires the matching `x-catalog-refresh-token` header. If the catalog service is listening, the route forwards the refresh there; otherwise it runs the refresh library itself. Cross-site browser requests and request bodies are rejected, concurrent refreshes are deduplicated, and a 30-second cooldown applies. Production (the Cloudflare Worker, and `npm start`, which runs the built Worker with `vite preview`) answers 401 to the POST. To refresh, run `npm run catalog:refresh`, commit `data/`, then deploy. If refresh fails after the app has already loaded a catalog, the browser keeps the last loaded catalog and reports the error.

`data/raw/cs5800-search.html`, `data/raw/cs6140-search.html`, and similarly named search files are research fixtures. Normal ingestion uses bulk subject pages instead.

### Generated files

- `data/catalog.json`: complete validated payload used by the application for the default program.
- `data/catalogs/<id>/`: per-program snapshots written by the catalog service. Git ignores `data/catalogs/` except the Northeastern files named in `.gitignore`: `programs.json`, the five published roadmaps, and the tracked reports. The Seattle roadmap keeps the 2026-09-12 source date. `data/published.json` lists the published roadmaps. The build copies those files, `data/catalog.json` and the registry to the Worker static assets.
- `data/courses.json`: normalized courses. Export/inspection only: no runtime code reads it, `data/catalog.json` already embeds the same courses.
- `data/requirements.json`: normalized degree rules as a requirement model v2 tree of rule groups (`DegreeRequirementV2` in `lib/types.ts`). Export/inspection only, same as above.
- `data/raw/.catalog-cache.json`: source URLs, validators, and fetch timestamps.

Do not hand-edit generated prerequisite relationships. Refresh or fix the parser instead.

## Normalized data model

The complete TypeScript definitions live in [`lib/types.ts`](lib/types.ts). Core shapes are:

```ts
type RequirementExpression =
  | { type: "none" }
  | {
      type: "course";
      code: string;
      minimumGrade?: string;
      concurrent?: boolean;
    }
  | { type: "all" | "any"; items: RequirementExpression[] }
  | { type: "unknown"; text: string };
```

Each normalized course includes:

- code, title, credit minimum, and optional credit maximum
- description and official URL
- prerequisite and corequisite expression trees
- raw prerequisite and corequisite wording
- referenced prerequisite and corequisite codes
- downstream prerequisite unlocks
- breadth categories and requirement type
- elective eligibility
- keyword-based recommendation topics
- explicit parsing uncertainties

Each catalog includes courses, degree requirements, source URLs, build timestamp, and warnings. Topic labels are recommendations inferred from catalog text; they are not official program classifications.

## Prerequisite and degree validation

Validation is conservative:

- Ordinary prerequisites require a completed, waived, or earlier-term course.
- A same-term course satisfies a prerequisite only when its parsed leaf explicitly permits concurrent enrollment.
- Corequisites may be completed earlier or placed in the same term.
- `all` and `any` expression structure remains intact. The graph shows course references, not a flattened substitute for the expression tree.
- Unknown clauses remain uncertain and block an unsupported eligibility claim.
- Waivers satisfy a named course requirement or dependency but award **zero credits**.
- Fixed-credit overrides are rejected. Variable-credit selections must remain within catalog bounds.
- External dependency placeholders never earn degree credit.
- Duplicate completed, waived, or planned courses produce issues rather than extra credit.
- Breadth allocation selects the required number of courses across the required number of areas.
- A course assigned to breadth is not counted again as an elective. Unused breadth-eligible courses may count toward electives when the catalog permits them.
- Degree satisfaction requires total credits, core, breadth, electives, and no blocking modeled issue.

The application cannot verify GPA, actual earned grades against minimum-grade clauses, advisor approval, thesis committee rules, enrollment restrictions, or term offerings. These limits remain visible in the audit.

## Planner persistence

The browser keeps each program's data in LocalStorage under its catalog key (storage v2). `lib/catalog-key.ts` holds the keys. `lib/plan.ts` validates browser data before use and bounds array sizes, text lengths, course-code format, credit values, term types, and unique term IDs. The course-code format comes from the catalog key, because the plan loads before the catalog.

| Value | v2 key | v1 key (default catalog only) |
| --- | --- | --- |
| Plan | `coursesplanner:v2:<catalog key>:plan` | `neu-mscs-planner-plan-v1` |
| Pathway edits | `coursesplanner:v2:<catalog key>:pathways` | `neu-mscs-planner-pathways-v1` |
| Career target | `coursesplanner:v2:<catalog key>:career-target` | `neu-mscs-career-target-v1` |
| Course target | `coursesplanner:v2:<catalog key>:course-target` | `neu-mscs-course-target-v1` |
| Graph and plan selection | `coursesplanner:v2:<catalog key>:workspace-selection` | `neu-mscs-workspace-selection-v1` |
| Remembered catalog key | `coursesplanner:catalog-key` | - |

The remembered catalog key must be a known key or an old id. Otherwise the browser uses the default catalog.

The v1 keys had no catalog key, so they belong to the default catalog. The migration runs one time and loses no data:

```mermaid
flowchart LR
  A[Load] --> B{v1 value?}
  B -- no --> C[Use v2]
  B -- yes --> D[Use v1 value, write nothing]
  D --> E[Next save writes v2]
  E --> F{v2 reads back unchanged?}
  F -- yes --> G[Remove v1]
  F -- no --> H[Keep v1, report the error]
```

The planner saves the plan right after it loads, so a valid v1 plan moves to v2 on the first visit. Pathway edits and targets move on their next save or reset.

A v1 value wins over a v2 value. A save removes the v1 value after the v2 read-back, so a v1 value that is still there is newer. A page that still runs the v1 code wrote it: a tab opened before the deploy, or a rollback. The next save moves it to v2.

Malformed or inaccessible LocalStorage data does not overwrite the stored value. This includes a v1 plan. The application starts with a fresh in-memory plan, reports the problem, and blocks automatic saving until the user explicitly resets the local plan. The recovery download gives the unreadable text.

Another tab of the same program gets each plan save through the `storage` event. A tab reloads only the plan of its own catalog key. A tab of the default catalog also reloads a v1 plan write from a tab that still runs the v1 code.

Suggested pathway edits affect recommendations only, never catalog requirements or degree validation.

## Local setup

Requirements:

- Node.js 22 or newer
- npm
- Network access only when refreshing missing or stale catalog sources

Install dependencies:

```bash
npm install
```

Generate or refresh normalized catalog data:

```bash
npm run catalog:refresh
```

Start the catalog service (optional, for background updates) and the app:

```bash
npm run catalog:serve
npm run dev
```

Open [http://localhost:3000/northeastern/computer-science-mscs-sea-8b0d00dbda/explore](http://localhost:3000/northeastern/computer-science-mscs-sea-8b0d00dbda/explore) for the course map (the default workspace). [http://localhost:3000](http://localhost:3000) is the college and program picker. Old top-level URLs (`/explore`, `/courses`, `/map` and the others) redirect to the program paths. See [`docs/ia.md`](docs/ia.md). Run only one `next dev` at a time: if you are working in `.worktrees/<slug>/`, start Next there and do not also run it at the repo root. Restart `next dev` if a session has been running for many hours; Turbopack memory eviction does not replace a process recycle. Keep the demo on loopback (`localhost` / `127.0.0.1`) if you use the in-app refresh button; `next dev` already does this by default. To run the production Worker build on your PC (workerd, port 3000):

```bash
npm run build
npm run start
```

Prefer the CLI for operators. To allow HTTP refresh outside development, set a local secret and send it as a header (never put this token in client-side code):

```bash
export CATALOG_REFRESH_TOKEN="a long random local secret"
curl -X POST -H "x-catalog-refresh-token: $CATALOG_REFRESH_TOKEN" http://127.0.0.1:3000/api/catalog
```

If raw cache entries are fresh, normal refresh rebuilds normalized JSON without downloading those sources. Force a network attempt with:

```bash
npm run catalog:refresh -- --force
```

Forced refresh still uses a previously cached source when its network request fails. It does not replace valid cache files with failed or invalid responses.

## Verification commands

```bash
npm test
npm run typecheck
npm run build
```

Browser acceptance criteria are documented in [`docs/acceptance-checklist.md`](docs/acceptance-checklist.md). Information architecture and old-path redirects are in [`docs/ia.md`](docs/ia.md). Command presence here is not a claim that a particular checkout has passed them; run all three after changing parser, validation, or UI code.

## Security and trust boundaries

- `GET /api/catalog` only reads the local cache. `POST /api/catalog` is not an unauthenticated refresh: it requires `CATALOG_REFRESH_TOKEN` via `x-catalog-refresh-token`, or is limited to `NODE_ENV=development`.
- Remote fetch targets come from committed source JSON files; refresh accepts no caller-supplied URL.
- Redirects must remain HTTPS on an allowlisted origin and may not enter blocked search/archive paths.
- Responses and cached files are size-bounded.
- Normalized disk JSON and LocalStorage JSON are validated before application use.
- Official links rendered in the UI are restricted to HTTPS hosts present in that catalog's `sources`.
- Refresh writes use temporary files and rename, so a failed parse does not partially replace normalized output.
- The catalog service binds loopback by default. No credentials, login state, server database, telemetry service, or cloud persistence is used.

## Known limitations

- Catalog HTML structure can change and require parser updates.
- Current requirements are tied to the parsed catalog edition, not automatically to a student's matriculation year.
- Actual schedules, seat availability, campus sections, and future offerings are unavailable.
- Keyword topic labels and editable pathways are guidance only.
- Special topics vary by term and cannot be characterized reliably from generic catalog descriptions.
- Co-op, practicum, thesis, project, and directed-study entries may require approvals or restrictions not encoded in catalog text.
- Grade-floor text is preserved, but the MVP does not collect grades or calculate GPA.
- External or unavailable department courses remain visible as uncertain placeholders until their approved bulk source is cached successfully.
- The application does not replace consultation with Northeastern advising or an official degree audit.
