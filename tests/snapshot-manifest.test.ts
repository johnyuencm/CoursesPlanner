import { strict as assert } from "node:assert";
import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { NextRequest } from "next/server";

import { handleRoadmapsRequest } from "../app/api/roadmaps/route";
import { runCatalogCli } from "../catalog-service/cli";
import { loadUniversityDirectory } from "../catalog-service/registry";
import { handleCatalogRequest } from "../catalog-service/server";
import { readCatalog } from "../lib/catalog";
import { listRoadmapUniversities, RoadmapReadError } from "../lib/roadmap-reader";
import { buildSnapshotAssets, type SnapshotManifest } from "../lib/snapshot-manifest";
import { PROGRAMS, PUBLISHED, ROADMAP, plantCrawlOutput, publishedCopy, roadmapFile } from "./published-copy";

const ROOT = process.cwd();
const KEY = "northeastern/computer-science-mscs-sea-8b0d00dbda";

const manifestOf = (assets: Map<string, string>) =>
  JSON.parse(assets.get("_snapshots/manifest.json")!) as SnapshotManifest;

test("the build manifest lists every published snapshot, and each listed file ships", async () => {
  const root = await publishedCopy();
  const assets = await buildSnapshotAssets(root).finally(() => rm(root, { recursive: true, force: true }));
  const manifest = manifestOf(assets);
  assert.deepEqual(manifest.catalogs.map(({ key, tier, file }) => ({ key, tier, file })), [
    { key: "northeastern/computer-science-mscs-sea-8b0d00dbda", tier: "audit", file: "data/catalog.json" },
    ...PUBLISHED.map((key) => ({ key, tier: "map", file: roadmapFile(key) })),
  ]);
  assert.equal(PUBLISHED[0], KEY);
  assert.equal(manifest.catalogs[1].edition, "2026-09-12T01:09:37.140Z");
  assert.deepEqual(
    [...assets.keys()].sort(),
    ["_snapshots/manifest.json", ...manifest.files.map((file) => `_snapshots/${file}`)].sort(),
  );
  // The shipped copies give the same API bodies as the disk files.
  assert.deepEqual(JSON.parse(assets.get("_snapshots/data/catalog.json")!), await readCatalog());
  assert.deepEqual(JSON.parse(assets.get(`_snapshots/${PROGRAMS}`)!), JSON.parse(await readFile(PROGRAMS, "utf8")));
  assert.deepEqual(JSON.parse(assets.get(`_snapshots/${ROADMAP}`)!), JSON.parse(await readFile(ROADMAP, "utf8")));
});

test("the build fails when a published snapshot is missing or invalid", async () => {
  const root = await publishedCopy();
  try {
    await writeFile(path.join(root, "data/published.json"), JSON.stringify([KEY, KEY]));
    await assert.rejects(buildSnapshotAssets(root), /invalid or duplicate catalog key/);
    await writeFile(path.join(root, "data/published.json"), JSON.stringify([KEY]));
    await writeFile(path.join(root, ROADMAP), "{ not json");
    await assert.rejects(buildSnapshotAssets(root), new RegExp(`Published snapshot ${KEY} is missing or invalid`));
    await writeFile(path.join(root, ROADMAP), JSON.stringify({ programId: "x" }));
    await assert.rejects(buildSnapshotAssets(root), /missing or invalid: Program roadmap/);
    await rm(path.join(root, ROADMAP));
    await assert.rejects(buildSnapshotAssets(root), /missing or invalid/);
    await writeFile(path.join(root, "data/published.json"), JSON.stringify(["northeastern/not-a-program"]));
    await assert.rejects(buildSnapshotAssets(root), /not-a-program is missing or invalid: Unknown roadmap program/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("the build reads only tracked files: ignored crawl output, an invalid status file included, changes nothing (#127)", async (t) => {
  const clean = await publishedCopy();
  const dirty = await publishedCopy();
  t.after(() => Promise.all([clean, dirty].map((root) => rm(root, { recursive: true, force: true }))));
  await plantCrawlOutput(dirty);
  assert.deepEqual(await buildSnapshotAssets(dirty), await buildSnapshotAssets(clean));
});

test("a roadmap read without programs.json names the missing file, also when the local crawl status says discovery is ready (#127, #136)", async (t) => {
  const root = await publishedCopy();
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(path.join(root, "data/catalogs/northeastern/.roadmap-crawl-status.json"), JSON.stringify({
    version: 1, universityId: "northeastern", status: "ready", discoveryStatus: "ready",
    queue: [], counts: { queued: 0, ready: PUBLISHED.length, unsupported: 0, error: 0 }, updatedAt: "2026-11-08T00:00:00.000Z",
  }));
  await rm(path.join(root, PROGRAMS));
  const program = KEY.split("/")[1];
  const log = t.mock.method(console, "error", () => {});
  const response = await handleRoadmapsRequest(
    new NextRequest(`http://localhost/api/roadmaps?university=northeastern&program=${program}`),
    root,
  );
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "The program list (programs.json) is missing." });
  // The route log and the CLI message give the path of the missing file (#151).
  assert.deepEqual(log.mock.calls.map((call) => call.arguments[0]), [`Roadmap read failed: Program list is missing: ${PROGRAMS}`]);
  // The operator view reads the crawl status, but the published list is lost, so it says the same (#155).
  for (const command of [[`--roadmap=${program}`, "--university=northeastern"], ["--list-programs", "--university=northeastern"]]) {
    await assert.rejects(
      runCatalogCli(command, { rootDir: root, write: () => {} }),
      { message: "Program list is missing: data/catalogs/northeastern/programs.json" },
      command[0],
    );
  }
  // The build names the same file. No published snapshot is at fault.
  await assert.rejects(buildSnapshotAssets(root), { message: "Program list is missing: data/catalogs/northeastern/programs.json" });
});

test("an invalid programs.json names the file in the CLI and the build, with no snapshot prefix (#151)", async (t) => {
  const root = await publishedCopy();
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(path.join(root, PROGRAMS), "{ not json");
  const message = /^Program list is invalid: data\/catalogs\/northeastern\/programs\.json: /;
  await assert.rejects(
    runCatalogCli([`--roadmap=${KEY.split("/")[1]}`, "--university=northeastern"], { rootDir: root, write: () => {} }),
    { message },
  );
  // The program list is at fault, not one published snapshot.
  await assert.rejects(buildSnapshotAssets(root), { message });
});

test("a bad field in programs.json is named, with the file path, in the CLI and the build (#156)", async (t) => {
  const root = await publishedCopy();
  t.after(() => rm(root, { recursive: true, force: true }));
  const valid = JSON.parse(await readFile(path.join(root, PROGRAMS), "utf8"));
  type List = { universityId: string; university: string; adapter: string; sourceUrl: string; programs: { status: string }[] };
  const cases: [field: string, change: (list: List) => void][] = [
    // A status that does not exist. The index is the order in the file.
    ["programs[3].status is invalid", (list) => { list.programs[3].status = "bogus"; }],
    // Only the top-level universityId changed. The error named the first program, not this field (#156).
    ["universityId does not match the university registry", (list) => { list.universityId = "northeastern-online"; }],
    // Each other registry field. The new sourceUrl is on an allowed origin, so only the registry check can stop it.
    ["university does not match the university registry", (list) => { list.university = "Northeastern University"; }],
    ["adapter does not match the university registry", (list) => { list.adapter = "other-adapter"; }],
    ["sourceUrl does not match the university registry", (list) => { list.sourceUrl = "https://catalog.northeastern.edu/graduate/"; }],
  ];
  for (const [field, change] of cases) {
    const list = structuredClone(valid);
    change(list);
    await writeFile(path.join(root, PROGRAMS), JSON.stringify(list));
    const message = `Program list is invalid: ${PROGRAMS}: ${field}`;
    await assert.rejects(
      runCatalogCli([`--roadmap=${KEY.split("/")[1]}`, "--university=northeastern"], { rootDir: root, write: () => {} }),
      { message },
      field,
    );
    await assert.rejects(buildSnapshotAssets(root), { message }, field);
  }
});

test("a lost programs.json of a published university is missing on every app endpoint, not queued, and the list keeps the other universities (#151, #186)", async (t) => {
  const root = await publishedCopy();
  t.after(() => rm(root, { recursive: true, force: true }));
  await rm(path.join(root, PROGRAMS));
  const get = async (query: string) => {
    const response = await handleRoadmapsRequest(new NextRequest(`http://localhost/api/roadmaps${query}`), root);
    return { status: response.status, body: await response.json() };
  };
  const log = t.mock.method(console, "error", () => {});
  // data/published.json lists northeastern programs, and the build ships each published list. So the file is lost.
  const missing = "The program list (programs.json) is missing.";
  assert.deepEqual(await get("?university=northeastern"), { status: 404, body: { error: missing } });
  // One lost list does not hide the other universities. Only northeastern is "error", with the same text (#186).
  const all = await get("");
  assert.equal(all.status, 200);
  // Every university of the registry stays in the list, in its order: not a fixed count that a new university breaks.
  const registry = await loadUniversityDirectory(path.join(root, "catalog-service", "universities.json"));
  assert.deepEqual(all.body.universities.map(({ id }: { id: string }) => id), registry.map(({ id }) => id));
  assert.deepEqual(
    all.body.universities
      .filter((entry: { status: { status: string } }) => entry.status.status === "error")
      .map(({ id, status }: { id: string; status: { discoveryStatus: string; reason: string } }) => [id, status.discoveryStatus, status.reason]),
    [["northeastern", "error", missing]],
  );
  // The text names no folder, so the server log gives it: one line per request.
  const logged = `Roadmap read failed: Program list is missing: ${PROGRAMS}`;
  assert.deepEqual(log.mock.calls.map((call) => call.arguments[0]), [logged, logged]);
  // Nothing published: no list means that discovery has not run yet, so the status stays queued.
  await writeFile(path.join(root, "data/published.json"), "[]");
  const list = await get("");
  assert.equal(list.status, 200);
  assert.equal(list.body.universities.find((entry: { id: string }) => entry.id === "northeastern").status.status, "queued");
  const directory = await get("?university=northeastern");
  assert.deepEqual([directory.status, directory.body.programs, directory.body.status.status], [200, [], "queued"]);
  // A program of a queued university is not in the (empty) list. The roadmap endpoint agrees with the directory.
  assert.deepEqual(await get("?university=northeastern&program=computer-science-mscs-sea-8b0d00dbda"), { status: 404, body: { error: "Unknown roadmap program." } });
  // Queued is a data state, not a fault: no more log lines.
  assert.equal(log.mock.callCount(), 2);
});

test("production keeps no university list that has an \"error\" entry, so a restored programs.json shows again (#186 review)", async (t) => {
  const root = await publishedCopy();
  const [cwd, env] = [process.cwd(), process.env.NODE_ENV];
  t.after(async () => {
    process.chdir(cwd);
    (process.env as Record<string, string | undefined>).NODE_ENV = env;
    await rm(root, { recursive: true, force: true });
  });
  // The route keeps each production body for the root of the process (the cwd), so run there.
  process.chdir(root);
  (process.env as Record<string, string | undefined>).NODE_ENV = "production";
  t.mock.method(console, "error", () => {}); // The reader logs the lost list (#151).
  const errors = async () => {
    const body = await (await handleRoadmapsRequest(new NextRequest("http://localhost/api/roadmaps"))).json();
    // The route decides on discoveryStatus: status is also "error" when only some programs of a university failed.
    return body.universities
      .filter((entry: { status: { discoveryStatus: string } }) => entry.status.discoveryStatus === "error")
      .map(({ id }: { id: string }) => id);
  };
  const programs = await readFile(path.join(root, PROGRAMS), "utf8");
  await rm(path.join(root, PROGRAMS));
  assert.deepEqual(await errors(), ["northeastern"]);
  // "Retry loading universities" must read the file again, not a kept answer of the fault.
  await writeFile(path.join(root, PROGRAMS), programs);
  assert.deepEqual(await errors(), []);
  // A good list is kept, as the Workers CPU limit needs: a later loss does not show until a restart.
  await rm(path.join(root, PROGRAMS));
  assert.deepEqual(await errors(), [], "production serves the kept good list");
});

test("the CLI --list-* commands and the catalog service tell a lost list from a queued one, as the app does (#155)", async (t) => {
  const root = await publishedCopy();
  t.after(() => rm(root, { recursive: true, force: true }));
  await rm(path.join(root, PROGRAMS));
  const log = t.mock.method(console, "error", () => {}); // The service logs each lost list (#151).
  const context = {
    sources: [], universities: await loadUniversityDirectory(), rootDir: root, statuses: () => ({}),
    refresh: async () => { throw new Error("A roadmap read never refreshes a catalog."); },
  };
  const service = async (pathname: string) => {
    const answer = await handleCatalogRequest("GET", new URL(`http://127.0.0.1${pathname}`), Buffer.alloc(0), context);
    return { status: answer.status, body: JSON.parse(answer.body) };
  };
  const cli = async (...command: string[]) => {
    let output = "";
    await runCatalogCli(command, { rootDir: root, write: (text) => { output += text; } });
    return JSON.parse(output);
  };
  // Published: the build shipped the list, so it is lost. The body is the app text; the CLI says what `--roadmap` says.
  for (const pathname of ["/universities/northeastern/programs", "/universities/northeastern/status"]) {
    assert.deepEqual(await service(pathname), { status: 404, body: { error: "The program list (programs.json) is missing." } }, pathname);
  }
  await assert.rejects(cli("--list-programs", "--university=northeastern"), { message: `Program list is missing: ${PROGRAMS}` });
  // The university lists keep every university. They agree with the app list, the "error" entry of northeastern included (#186).
  type List = { universities: { id: string; status: { updatedAt: string; reason?: string } }[] };
  const timeless = (list: List) => list.universities.map(({ status: { updatedAt: _time, ...status }, ...entry }) => ({ ...entry, status }));
  log.mock.resetCalls();
  const appList = timeless(await (await handleRoadmapsRequest(new NextRequest("http://localhost/api/roadmaps"), root)).json());
  assert.equal(appList.find((entry) => entry.id === "northeastern")?.status.reason, "The program list (programs.json) is missing.");
  assert.deepEqual(timeless(await cli("--list-universities")), appList, "--list-universities");
  assert.deepEqual(timeless((await service("/universities")).body), appList, "GET /universities");
  // Each list logs the file (the CLI on stderr), so the true cause is not lost.
  assert.deepEqual(log.mock.calls.map((call) => call.arguments[0]), Array(3).fill(`Roadmap read failed: Program list is missing: ${PROGRAMS}`));
  // Nothing published: discovery has not run yet, so the operator view says queued, as the app does.
  await writeFile(path.join(root, "data/published.json"), "[]");
  const northeastern = (list: { universities: { id: string; status: { status: string } }[] }) =>
    list.universities.find((entry) => entry.id === "northeastern")!.status.status;
  assert.equal(northeastern(await cli("--list-universities")), "queued");
  const directory = await cli("--list-programs", "--university=northeastern");
  assert.deepEqual([directory.programs, directory.status.status], [[], "queued"]);
  const queued = await service("/universities/northeastern/status");
  assert.deepEqual([queued.status, queued.body.status], [200, "queued"]);
  // A local crawl that is not published and lost its list: only the ignored crawl status knows (docs/deploy.md).
  // The app reads tracked files only (#127), so it says queued. The operator view reads the status and gives the cause.
  await writeFile(path.join(root, "data/catalogs/northeastern/.roadmap-crawl-status.json"), JSON.stringify({
    version: 1, universityId: "northeastern", status: "ready", discoveryStatus: "ready",
    queue: [], counts: { queued: 0, ready: PUBLISHED.length, unsupported: 0, error: 0 }, updatedAt: "2026-11-08T00:00:00.000Z",
  }));
  const app = await handleRoadmapsRequest(new NextRequest("http://localhost/api/roadmaps?university=northeastern"), root);
  assert.deepEqual([app.status, (await app.json()).status?.status], [200, "queued"]);
  const cause = "Completed discovery is missing its program directory";
  await assert.rejects(cli("--list-programs", "--university=northeastern"), { message: cause });
  assert.deepEqual(await service("/universities/northeastern/status"), { status: 503, body: { error: "Roadmap data is temporarily unavailable." } });
  assert.equal(log.mock.calls.at(-1)?.arguments[0], `Roadmap read failed: ${cause}`);
  // This cause is not one lost list, so the university lists fail as a whole: fix or delete the status file first (#186).
  await assert.rejects(cli("--list-universities"), { message: cause });
  assert.deepEqual(await service("/universities"), { status: 503, body: { error: "Roadmap data is temporarily unavailable." } });
});

test("only a lost or invalid program list keeps the other universities: any other read error fails the list (#186)", async () => {
  const universities = await loadUniversityDirectory();
  for (const kind of ["unknown-university", "unknown-program", "not-ready"] as const) {
    const error = new RoadmapReadError(kind, `${kind} detail`);
    await assert.rejects(listRoadmapUniversities(universities, ROOT, async () => { throw error; }), error, kind);
  }
});

test("a broken data/published.json gives the generic 503, the server log names the file, and the build gives the same text (#151, #186)", async (t) => {
  const root = await publishedCopy();
  t.after(() => rm(root, { recursive: true, force: true }));
  // The app reads data/published.json only when a program list is missing: lost, or not crawled yet?
  await rm(path.join(root, PROGRAMS));
  const log = t.mock.method(console, "error", () => {});
  for (const [content, line] of [
    ["{ not json", /^Roadmap read failed: data\/published\.json: /],
    // Not a list of catalog keys: the build fails on it, so "queued" would be false.
    ["{}", /^Roadmap read failed: data\/published\.json must be a JSON array of catalog keys$/],
  ] as const) {
    log.mock.resetCalls();
    await writeFile(path.join(root, "data/published.json"), content);
    const response = await handleRoadmapsRequest(new NextRequest("http://localhost/api/roadmaps"), root);
    assert.deepEqual(
      { status: response.status, body: await response.json() },
      { status: 503, body: { error: "Roadmap data is temporarily unavailable." } },
      content,
    );
    assert.deepEqual(log.mock.calls.map((call) => line.test(String(call.arguments[0]))), [true], content);
    // The build reads the file with the reader of the app, so it fails with the text of the log line (#186).
    const message = String(log.mock.calls[0].arguments[0]).replace(/^Roadmap read failed: /, "");
    await assert.rejects(buildSnapshotAssets(root), { message }, content);
  }
  // The app reads an absent file as "not published", because the Worker does not ship it. The build needs the file.
  await rm(path.join(root, "data/published.json"));
  await assert.rejects(buildSnapshotAssets(root), { message: "data/published.json is missing" });
});

test("the app reads only tracked files: with local crawl output, each roadmap API answer is as from a clean copy (#127)", async (t) => {
  const clean = await publishedCopy();
  const dirty = await publishedCopy();
  t.after(() => Promise.all([clean, dirty].map((root) => rm(root, { recursive: true, force: true }))));
  await plantCrawlOutput(dirty);
  const get = async (root: string, query: string) => {
    const response = await handleRoadmapsRequest(new NextRequest(`http://localhost/api/roadmaps${query}`), root);
    return { status: response.status, body: await response.json() };
  };
  // Other universities have no files, and their status time is the request time.
  const northeastern = async (root: string) => {
    const list = await get(root, "");
    return { status: list.status, entry: list.body.universities?.find((entry: { id: string }) => entry.id === "northeastern") };
  };
  for (const query of ["", "?university=northeastern", ...PUBLISHED.map((key) => `?university=${key.replace("/", "&program=")}`)]) {
    const read = query ? (root: string) => get(root, query) : northeastern;
    const expected = await read(clean);
    assert.equal(expected.status, 200, query);
    assert.deepEqual(await read(dirty), expected, query);
  }
  // The CLI roadmap read is the same read.
  for (const key of PUBLISHED) {
    const [university, program] = key.split("/");
    const roadmap = async (root: string) => {
      let output = "";
      await runCatalogCli([`--roadmap=${program}`, `--university=${university}`], { rootDir: root, write: (text) => { output += text; } });
      return output;
    };
    assert.deepEqual(await roadmap(dirty), await roadmap(clean), key);
  }
});

test("only the crawler's operator view reads the crawl status, and an invalid status names its file", async (t) => {
  const root = await publishedCopy();
  t.after(() => rm(root, { recursive: true, force: true }));
  await plantCrawlOutput(root);
  const message = `${path.join(root, "data/catalogs/northeastern/.roadmap-crawl-status.json")}: Roadmap crawl status universityId is invalid`;
  for (const command of [["--list-programs", "--university=northeastern"], ["--list-universities"]]) {
    await assert.rejects(runCatalogCli(command, { rootDir: root, write: () => {} }), { message }, command[0]);
  }
});

test("the manifest tier comes from validation: credits that do not add up give the Map tier", async () => {
  const root = await publishedCopy();
  try {
    const file = path.join(root, "data/catalog.json");
    const catalog = JSON.parse(await readFile(file, "utf8"));
    catalog.requirements.root.children.find((group: { id: string }) => group.id === "electives").credits = 8; // 8 core + 12 breadth + 8 electives is not 32
    await writeFile(file, JSON.stringify(catalog));
    assert.equal(manifestOf(await buildSnapshotAssets(root)).catalogs[0].tier, "map");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("removing a program from the allowlist removes it from the shipped site", async () => {
  const root = await publishedCopy();
  try {
    await writeFile(path.join(root, "data/published.json"), "[]");
    const manifest = manifestOf(await buildSnapshotAssets(root));
    assert.deepEqual(manifest.catalogs.map((entry) => entry.tier), ["audit"]);
    assert.deepEqual(manifest.files, ["catalog-service/universities.json", "data/catalog.json"]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

// PR #54 finding 3: no module bundles snapshot files, so Node tools treat a deleted folder as missing.
test("the CLI and readers treat a deleted snapshot folder as missing, not as a module error", async (t) => {
  const root = await publishedCopy();
  t.mock.method(console, "error", () => {}); // The 404 logs the lost program list (#151).
  try {
    await rm(path.join(root, "data/catalogs/northeastern"), { recursive: true });
    // northeastern is published, so its list is lost, not queued: the CLI names the file (#155).
    await assert.rejects(
      runCatalogCli(["--list-programs", "--university=northeastern"], { rootDir: root, write: () => {} }),
      { message: `Program list is missing: ${PROGRAMS}` },
    );
    const response = await handleRoadmapsRequest(
      new NextRequest(`http://localhost/api/roadmaps?university=northeastern&program=${KEY.split("/")[1]}`),
      root,
    );
    assert.equal(response.status, 404);
    await assert.rejects(readCatalog(path.join(root, "data", "other.json")), /ENOENT/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("no source file imports a snapshot JSON file into the Worker bundle", async () => {
  const offenders: string[] = [];
  for (const dir of ["app", "lib", "components", "catalog-service", "."]) {
    const entries = dir === "." ? ["worker.ts", "vite.config.ts"] : await readdir(path.join(ROOT, dir), { recursive: true });
    for (const entry of entries) {
      if (!/\.tsx?$/.test(entry)) continue;
      const source = await readFile(path.join(ROOT, dir, entry), "utf8");
      if (/from\s+["'][^"']*(data\/catalog|universities)[^"']*\.json["']/.test(source)) offenders.push(`${dir}/${entry}`);
    }
  }
  assert.deepEqual(offenders, []);
});
