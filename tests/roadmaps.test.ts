import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { getAdapter } from "../catalog-service/adapters";
import { crawlRoadmaps } from "../catalog-service/roadmaps";
import {
  validateDiscoveredPrograms,
  validateProgramRoadmap,
  validateRoadmapCrawlStatus,
} from "../lib/catalog";
import type { UniversityDirectoryEntry } from "../lib/source-types";
import type {
  Course,
  DiscoveredPrograms,
  ProgramRoadmap,
  RoadmapCrawlStatus,
} from "../lib/types";

const timestamp = "2026-09-16T00:00:00.000Z";
const origin = "https://catalog.example.edu";
const fixture = (filePath: string) =>
  readFileSync(path.join(process.cwd(), filePath), "utf8");

function roadmapCourse(
  code: string,
  overrides: Partial<Course> = {},
): Course {
  return {
    code,
    title: `Course ${code}`,
    credits: 4,
    description: `Official description for ${code}.`,
    prerequisites: { type: "none" },
    corequisites: { type: "none" },
    prerequisiteText: "",
    corequisiteText: "",
    prerequisiteCodes: [],
    corequisiteCodes: [],
    unlocks: [],
    breadthCategories: [],
    requirementType: "program",
    electiveEligible: false,
    topics: [],
    officialUrl: `${origin}/courses/${encodeURIComponent(code)}`,
    uncertainties: [],
    ...overrides,
  };
}

function validRoadmap(): ProgramRoadmap {
  return {
    universityId: "example-university",
    university: "Example University",
    programId: "computer-science-ms",
    program: "Computer Science, MS",
    adapter: "fixture-adapter",
    officialUrl: `${origin}/programs/computer-science-ms/`,
    programCourseCodes: ["6.006", "CS-UY 1114"],
    courses: [
      roadmapCourse("6.006", { unlocks: ["CS-UY 1114"] }),
      roadmapCourse("CS-UY 1114", {
        prerequisites: { type: "course", code: "6.006" },
        prerequisiteText: "6.006",
        prerequisiteCodes: ["6.006"],
      }),
    ],
    lastUpdated: timestamp,
    sources: [
      `${origin}/programs/computer-science-ms/`,
      `${origin}/courses/`,
    ],
    warnings: [],
  };
}

const discoveryXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://catalog.northeastern.edu/graduate/computer-information-science/computer-science/</loc></url>
  <url><loc>https://catalog.northeastern.edu/graduate/computer-information-science/computer-science/computer-science-mscs-sea/</loc></url>
  <url><loc>https://catalog.northeastern.edu/graduate/computer-information-science/computer-science/computer-science-mscs-sjo/</loc></url>
</urlset>`;

function supportedUniversity(
  id: string,
  region: "us" | "world",
  priority: number,
): UniversityDirectoryEntry {
  return {
    id,
    university: id === "us-supported" ? "US Supported" : "World Supported",
    region,
    priority,
    catalogUrl: "https://catalog.northeastern.edu/",
    support: "supported",
    enabled: true,
    crawl: {
      adapter: "northeastern-acalog",
      discoverySource: {
        key: "programs",
        url: "https://catalog.northeastern.edu/sitemap.xml",
        fileName: "sitemap.xml",
        required: true,
        format: "xml",
      },
      requestDelayMs: 0,
      robotsUrl: "https://catalog.northeastern.edu/robots.txt",
      allowedOrigins: ["https://catalog.northeastern.edu"],
    },
  };
}

function metadataUniversity(): UniversityDirectoryEntry {
  return {
    id: "mit",
    university: "MIT",
    region: "us",
    priority: 1,
    catalogUrl: "https://catalog.mit.edu/",
    support: "unverified",
    enabled: false,
  };
}

function crawlerFetch(calls: string[], disallowGraduate = false, sitemap = discoveryXml): typeof fetch {
  return async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.endsWith("/robots.txt")) {
      return new Response(
        `User-agent: *\n${disallowGraduate ? "Disallow: /graduate/\n" : ""}`,
        { status: 200, headers: { "content-type": "text/plain" } },
      );
    }
    if (url.endsWith("/sitemap.xml")) {
      return new Response(sitemap, {
        status: 200,
        headers: { "content-type": "application/xml", etag: '"sitemap"' },
      });
    }
    if (url.includes("computer-science-mscs-")) {
      const html = fixture("data/raw/mscs-sea-program.html");
      return new Response(
        url.includes("-sjo/")
          ? html.replace("Computer Science, MSCS (Seattle)", "Computer Science, MSCS (San Jose)")
          : html,
        { status: 200, headers: { "content-type": "text/html", etag: '"program"' } },
      );
    }
    const subject = url.match(/\/course-descriptions\/(cs|cy|ds|dads)\//)?.[1];
    if (subject) {
      return new Response(fixture(`data/raw/${subject}.html`), {
        status: 200,
        headers: { "content-type": "text/html", etag: `"${subject}"` },
      });
    }
    throw new Error(`Unexpected roadmap fetch: ${url}`);
  };
}

test("program roadmap validation accepts bounded international course IDs and complete edges", () => {
  assert.doesNotThrow(() => validateProgramRoadmap(validRoadmap()));
});

test("program roadmap validation rejects incomplete references and unlock indexes", () => {
  const missingReference = structuredClone(validRoadmap());
  missingReference.courses[1].corequisites = {
    type: "course",
    code: "COMP 1000A",
  };
  missingReference.courses[1].corequisiteText = "COMP 1000A";
  missingReference.courses[1].corequisiteCodes = ["COMP 1000A"];
  assert.throws(
    () => validateProgramRoadmap(missingReference),
    /relationship references missing metadata/,
  );

  const missingUnlock = structuredClone(validRoadmap());
  missingUnlock.courses[0].unlocks = [];
  assert.throws(
    () => validateProgramRoadmap(missingUnlock),
    /unlock indexes do not match prerequisite edges/,
  );
});

test("program roadmap validation rejects nonofficial sources and degree requirements", () => {
  const unsafe = structuredClone(validRoadmap());
  unsafe.courses[0].officialUrl = "https://example.com/course";
  assert.throws(() => validateProgramRoadmap(unsafe), /Invalid roadmap course record/);

  const fabricated = {
    ...validRoadmap(),
    requirements: { totalCredits: 32 },
  };
  assert.throws(
    () => validateProgramRoadmap(fabricated),
    /must not contain degree requirements/,
  );
});

test("discovered programs and persisted crawl status validate queue state", () => {
  const programs: DiscoveredPrograms = {
    version: 1,
    universityId: "example-university",
    university: "Example University",
    adapter: "fixture-adapter",
    sourceUrl: `${origin}/programs/`,
    discoveredAt: timestamp,
    programs: [
      {
        id: "computer-science-ms",
        universityId: "example-university",
        university: "Example University",
        name: "Computer Science, MS",
        kind: "degree",
        officialUrl: `${origin}/programs/computer-science-ms/`,
        status: "queued",
        statusUpdatedAt: timestamp,
      },
    ],
  };
  assert.doesNotThrow(() => validateDiscoveredPrograms(programs));

  const status: RoadmapCrawlStatus = {
    version: 1,
    universityId: "example-university",
    status: "queued",
    discoveryStatus: "ready",
    queue: ["computer-science-ms"],
    counts: { queued: 1, ready: 0, unsupported: 0, error: 0 },
    updatedAt: timestamp,
  };
  assert.doesNotThrow(() => validateRoadmapCrawlStatus(status));

  const duplicateQueue = structuredClone(status);
  duplicateQueue.queue.push("computer-science-ms");
  duplicateQueue.counts.queued = 2;
  assert.throws(
    () => validateRoadmapCrawlStatus(duplicateQueue),
    /duplicate program id/,
  );
});

/** A valid program list with two ready programs. `change` breaks one part of it. */
function programList(change: (list: Record<string, unknown> & { programs: Record<string, unknown>[] }) => void) {
  const program = (id: string) => ({
    id,
    universityId: "example-university",
    university: "Example University",
    name: `Program ${id}`,
    kind: "degree",
    officialUrl: `${origin}/programs/${id}/`,
    status: "ready",
    statusUpdatedAt: timestamp,
  });
  const list = {
    version: 1,
    universityId: "example-university",
    university: "Example University",
    adapter: "fixture-adapter",
    sourceUrl: `${origin}/programs/`,
    discoveredAt: timestamp,
    programs: [program("first-ms"), program("second-ms")] as Record<string, unknown>[],
  };
  change(list);
  return list;
}

test("a program list error names the index and the field of the bad program (#156)", () => {
  assert.doesNotThrow(() => validateDiscoveredPrograms(programList(() => {}), [origin]));
  const cases: [message: string, change: Parameters<typeof programList>[0]][] = [
    ["programs[1] must be an object", (list) => { list.programs[1] = "second-ms" as never; }],
    ["programs[1].id is invalid", (list) => { list.programs[1].id = "Second MS"; }],
    ["programs[1].id is a duplicate", (list) => { list.programs[1].id = "first-ms"; }],
    ["programs[1].universityId does not match universityId", (list) => { list.programs[1].universityId = "other-university"; }],
    ["programs[1].university does not match university", (list) => { list.programs[1].university = "Other University"; }],
    ["programs[1].name is invalid", (list) => { list.programs[1].name = " "; }],
    ["programs[1].kind is invalid", (list) => { list.programs[1].kind = "course"; }],
    ["programs[1].status is invalid", (list) => { list.programs[1].status = "bogus"; }],
    ["programs[1].statusUpdatedAt is invalid", (list) => { list.programs[1].statusUpdatedAt = "yesterday"; }],
    ["programs[1].officialUrl must be an HTTPS URL on an allowed origin", (list) => { list.programs[1].officialUrl = "https://elsewhere.example.com/second-ms/"; }],
    ["programs[1].officialUrl is a duplicate", (list) => { list.programs[1].officialUrl = list.programs[0].officialUrl; }],
    ["programs[1].name is required for a ready program", (list) => { delete list.programs[1].name; }],
    ["programs[1].reason is invalid", (list) => { list.programs[1].reason = "x".repeat(501); }],
    ["programs[1].reason is required for an unsupported or error program", (list) => { list.programs[1].status = "error"; }],
  ];
  for (const [message, change] of cases) {
    assert.throws(() => validateDiscoveredPrograms(programList(change), [origin]), { message }, message);
  }
});

test("a program list error names the top-level field (#156)", () => {
  const cases: [message: string, change: Parameters<typeof programList>[0]][] = [
    ["universityId is invalid", (list) => { list.universityId = "Example University"; }],
    ["university is invalid", (list) => { list.university = " "; }],
    ["adapter is invalid", (list) => { delete list.adapter; }],
    ["discoveredAt is invalid", (list) => { list.discoveredAt = "yesterday"; }],
    ["sourceUrl must be an HTTPS URL", (list) => { list.sourceUrl = "http://catalog.example.edu/programs/"; }],
    ["sourceUrl is outside allowed origins", (list) => { list.sourceUrl = "https://elsewhere.example.com/programs/"; }],
    ["programs must be an array", (list) => { list.programs = {} as never; }],
  ];
  for (const [message, change] of cases) {
    assert.throws(() => validateDiscoveredPrograms(programList(change), [origin]), { message }, message);
  }
});

test("Northeastern adapter discovers official program leaves from the catalog sitemap", () => {
  const adapter = getAdapter("northeastern-acalog");
  assert.ok(adapter.discoverPrograms);
  const programs = adapter.discoverPrograms(
    fixture("tests/fixtures/northeastern-programs.xml"),
    "https://catalog.northeastern.edu/sitemap.xml",
  );

  assert.deepEqual(
    programs.map((program) => program.officialUrl),
    [
      "https://catalog.northeastern.edu/graduate/computer-information-science/computer-science/computer-science-mscs-sea/",
      "https://catalog.northeastern.edu/graduate/computer-information-science/computer-science/computer-science-phd/",
      "https://catalog.northeastern.edu/undergraduate/computer-information-science/computer-science/minor/",
    ],
  );
  assert.equal(new Set(programs.map((program) => program.id)).size, programs.length);
});

test("Northeastern adapter extracts program scope and builds a known prerequisite unlock edge", () => {
  const adapter = getAdapter("northeastern-acalog");
  assert.ok(adapter.parseProgramScope);
  assert.ok(adapter.courseSources);
  assert.ok(adapter.buildRoadmapGraph);

  const scope = adapter.parseProgramScope(
    fixture("data/raw/mscs-sea-program.html"),
    "https://catalog.northeastern.edu/graduate/computer-information-science/computer-science/computer-science-mscs-sea/",
  );
  assert.ok(scope);
  assert.equal(scope.name, "Computer Science, MSCS (Seattle)");
  assert.equal(scope.kind, "degree");
  assert.ok(scope.programCourseCodes.includes("CS 5010"));
  assert.ok(scope.programCourseCodes.includes("CS 5500"));
  assert.equal("requirements" in scope, false);

  const courseSources = adapter.courseSources(
    scope.programCourseCodes,
    "https://catalog.northeastern.edu",
  );
  assert.deepEqual(
    courseSources.map((source) => source.key),
    ["course:DADS", "course:CY", "course:DS", "course:CS"].sort(),
  );

  const parsedCourses = ["cs", "cy", "ds", "dads"].flatMap((subject) =>
    adapter.parseCourses(
      fixture(`data/raw/${subject}.html`),
      `https://catalog.northeastern.edu/course-descriptions/${subject}/`,
    ),
  );
  const courses = adapter.buildRoadmapGraph(
    parsedCourses,
    scope.programCourseCodes,
    "https://catalog.northeastern.edu",
  );
  const byCode = new Map(courses.map((course) => [course.code, course]));

  assert.ok(byCode.get("CS 5010")?.unlocks.includes("CS 5500"));
  assert.ok(byCode.get("CS 5500")?.prerequisiteCodes.includes("CS 5010"));
  assert.equal(byCode.get("CS 5010")?.requirementType, "program");
});

test("roadmap crawl is bounded, resumable, US-first, and reuses university course caches", { timeout: 60_000 }, async () => {
  const rootDir = await mkdtemp(path.join(tmpdir(), "roadmap-crawl-"));
  const calls: string[] = [];
  const universities = [
    supportedUniversity("world-supported", "world", 1),
    metadataUniversity(),
    supportedUniversity("us-supported", "us", 20),
  ];
  const options = {
    rootDir,
    universities,
    fetchImpl: crawlerFetch(calls),
    now: () => new Date(timestamp),
  };

  try {
    const first = await crawlRoadmaps({ ...options, limit: 1 });
    assert.deepEqual(first.processed, [
      { universityId: "us-supported", type: "discovery", status: "queued" },
    ]);
    assert.equal(calls.some((url) => url.includes("catalog.mit.edu")), false);

    const programsFile = path.join(rootDir, "data", "catalogs", "us-supported", "programs.json");
    const statusFile = path.join(rootDir, "data", "catalogs", "us-supported", ".roadmap-crawl-status.json");
    const discovered = JSON.parse(await readFile(programsFile, "utf8")) as DiscoveredPrograms;
    const firstStatus = JSON.parse(await readFile(statusFile, "utf8")) as RoadmapCrawlStatus;
    assert.equal(discovered.programs.length, 2);
    assert.equal(firstStatus.counts.queued, 2);
    assert.deepEqual(firstStatus.queue, discovered.programs.map((program) => program.id));

    const second = await crawlRoadmaps({ ...options, limit: 1 });
    assert.equal(second.processed[0]?.universityId, "us-supported");
    assert.equal(second.processed[0]?.type, "program");
    assert.equal(second.processed[0]?.status, "ready");
    const firstProgramId = discovered.programs[0].id;
    assert.equal(second.processed[0]?.programId, firstProgramId);
    const roadmapFile = path.join(rootDir, "data", "catalogs", "us-supported", "roadmaps", `${firstProgramId}.json`);
    const roadmap = JSON.parse(await readFile(roadmapFile, "utf8"));
    validateProgramRoadmap(roadmap, ["https://catalog.northeastern.edu"]);
    const byCode = new Map(roadmap.courses.map((course) => [course.code, course] as const));
    assert.ok(byCode.get("CS 5010")?.unlocks.includes("CS 5500"));
    const courseFetches = calls.filter((url) => url.includes("/course-descriptions/")).length;
    assert.ok(courseFetches > 0);

    const third = await crawlRoadmaps({ ...options, limit: 1 });
    assert.equal(third.processed[0]?.universityId, "us-supported");
    assert.equal(third.processed[0]?.programId, discovered.programs[1].id);
    assert.equal(third.processed[0]?.status, "ready");
    assert.equal(
      calls.filter((url) => url.includes("/course-descriptions/")).length,
      courseFetches,
      "shared subject pages should be fetched once per university",
    );

    const fourth = await crawlRoadmaps({ ...options, limit: 1 });
    assert.deepEqual(fourth.processed, [
      { universityId: "world-supported", type: "discovery", status: "queued" },
    ]);
  } finally {
    await rm(rootDir, { recursive: true, force: true });
  }
});

test("the crawl writes the short name from the university config, also after a reset (#117)", { timeout: 60_000 }, async () => {
  const rootDir = await mkdtemp(path.join(tmpdir(), "roadmap-short-name-"));
  const directory = path.join(rootDir, "data", "catalogs", "us-supported");
  const university = supportedUniversity("us-supported", "us", 20);
  const options = { rootDir, limit: 1, fetchImpl: crawlerFetch([]), now: () => new Date(timestamp) };
  try {
    await crawlRoadmaps({ ...options, universities: [university] }); // discovery
    const programId = (JSON.parse(await readFile(path.join(directory, "programs.json"), "utf8")) as DiscoveredPrograms).programs[0]!.id;
    const named = { ...university, crawl: { ...university.crawl!, shortNames: { [programId]: "US MSCS Seattle" } } };
    const shortName = async () =>
      (JSON.parse(await readFile(path.join(directory, "roadmaps", `${programId}.json`), "utf8")) as ProgramRoadmap).shortName;
    await crawlRoadmaps({ ...options, universities: [named] });
    assert.equal(await shortName(), "US MSCS Seattle");
    // A reset: without the crawl state, the crawl discovers the programs again and rewrites the roadmap.
    // Also when the university is published: only the app and the operator view call its list lost (#155).
    await writeFile(path.join(rootDir, "data", "published.json"), JSON.stringify([`us-supported/${programId}`]));
    await rm(path.join(directory, "programs.json"));
    await rm(path.join(directory, ".roadmap-crawl-status.json"));
    await crawlRoadmaps({ ...options, universities: [named] });
    const again = await crawlRoadmaps({ ...options, universities: [named] });
    assert.deepEqual(again.processed, [{ universityId: "us-supported", type: "program", programId, status: "ready" }]);
    assert.equal(await shortName(), "US MSCS Seattle", "a new crawl keeps the short name");
  } finally {
    await rm(rootDir, { recursive: true, force: true });
  }
});

test("roadmap crawl enforces limits, metadata skips, and robots rules", async () => {
  const rootDir = await mkdtemp(path.join(tmpdir(), "roadmap-safety-"));
  const calls: string[] = [];
  const supported = supportedUniversity("us-supported", "us", 20);
  try {
    await assert.rejects(
      () => crawlRoadmaps({ rootDir, universities: [supported], limit: 0 }),
      /limit must be an integer from 1 through 100/,
    );
    const metadataOnly = await crawlRoadmaps({
      rootDir,
      universities: [metadataUniversity(), supported],
      universityId: "mit",
      limit: 1,
      fetchImpl: async () => {
        throw new Error("metadata-only university must not fetch");
      },
    });
    assert.deepEqual(metadataOnly.processed, []);

    const options = {
      rootDir,
      universities: [supported],
      limit: 1,
      fetchImpl: crawlerFetch(calls, true),
      now: () => new Date(timestamp),
    };
    await crawlRoadmaps(options);
    const second = await crawlRoadmaps(options);
    assert.equal(second.processed[0]?.type, "program");
    assert.equal(second.processed[0]?.status, "error");
    assert.equal(calls.some((url) => url.includes("computer-science-mscs-sea")), false);

    const persisted = JSON.parse(
      await readFile(path.join(rootDir, "data", "catalogs", "us-supported", "programs.json"), "utf8"),
    ) as DiscoveredPrograms;
    assert.equal(persisted.programs[0].status, "error");
    assert.match(persisted.programs[0].reason ?? "", /robots\.txt disallows/);
  } finally {
    await rm(rootDir, { recursive: true, force: true });
  }
});

test("a discovery error names programs.json and the field that failed (#156)", async () => {
  const rootDir = await mkdtemp(path.join(tmpdir(), "roadmap-discovery-error-"));
  // The adapter removes the query after it removes duplicate links, so this sitemap gives one program twice.
  const leaf = "https://catalog.northeastern.edu/graduate/computer-information-science/computer-science/computer-science-mscs-sea/";
  const sitemap = `<urlset><url><loc>${leaf}</loc></url><url><loc>${leaf}?print=1</loc></url></urlset>`;
  try {
    const result = await crawlRoadmaps({
      rootDir, universities: [supportedUniversity("us-supported", "us", 20)], limit: 1,
      fetchImpl: crawlerFetch([], false, sitemap), now: () => new Date(timestamp),
    });
    assert.deepEqual(result.processed, [{ universityId: "us-supported", type: "discovery", status: "error" }]);
    const status = JSON.parse(
      await readFile(path.join(rootDir, "data", "catalogs", "us-supported", ".roadmap-crawl-status.json"), "utf8"),
    ) as RoadmapCrawlStatus;
    assert.equal(status.reason, "programs.json: programs[1].id is a duplicate");
  } finally {
    await rm(rootDir, { recursive: true, force: true });
  }
});
