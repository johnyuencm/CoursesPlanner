import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { addableLineCourses, addableProgramCodes, appendCoursesToSemester, applyPrerequisiteFix, canRestorePlanBackup, createPlanBackupDownload, emptyPlan, isCatalogOutage, loadPlan, MAX_COURSES_PER_SEMESTER, migratePlan, moveCourseToSemester, parsePlan, parsePlanBackup, PLAN_BACKUP_FILENAME, PLAN_RECOVERY_FILENAME, planStorageKey, recordedCourseCodes, restorePlan, savePlan, serializePlanBackup, suggestedPrerequisiteFix, summarizePlan } from "../lib/plan";
import { CATALOG_KEY_PREFERENCE, DEFAULT_CATALOG_KEY, readCatalogValue, rememberedCatalogKey, V1_STORAGE_KEYS, writeCatalogValue } from "../lib/catalog-key";
import type { Catalog, StudentPlan } from "../lib/types";
import { validatePlan } from "../lib/requirements-v2";

const KEY = DEFAULT_CATALOG_KEY;
const STORAGE_KEY = planStorageKey(KEY);
/** The program of a backup in these tests: the default catalog and its catalog year. */
const BACKUP = { key: KEY, edition: "2026-2027" };

function memoryStorage(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  const writes: string[] = [];
  return {
    map,
    writes,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { writes.push(`set ${key}`); map.set(key, value); },
    removeItem: (key: string) => { writes.push(`remove ${key}`); map.delete(key); },
  };
}

test("emptyPlan starts in Fall 2026 with five fresh terms and one co-op", () => {
  const first = emptyPlan();
  const second = emptyPlan();
  assert.equal(first.version, 1);
  assert.equal(first.semesters[0].name, "Fall 2026");
  assert.equal(first.semesters.length, 5);
  assert.equal(first.semesters.filter((semester) => semester.type === "coop").length, 1);
  first.semesters[0].courses.push({ code: "CS 5010" });
  assert.deepEqual(second.semesters[0].courses, []);
});

test("parsePlan accepts valid version-1 data and preserves well-formed unknown catalog codes", () => {
  const parsed = parsePlan({
    version: 1,
    completedCourses: ["CY 9999"],
    waivedCourses: ["CS 5010"],
    completedCredits: { "CY 9999": 4 },
    semesters: [
      {
        id: "fall-2026",
        name: "Fall 2026",
        type: "academic",
        courses: [{ code: "CS 5800", credits: 4 }],
      },
    ],
  });
  assert.deepEqual(parsed.completedCourses, ["CY 9999"]);
  assert.deepEqual(parsed.semesters[0].courses[0], { code: "CS 5800", credits: 4 });
});

test("parsePlan rejects malformed versions, course codes, credit values, and semester fields", () => {
  const valid = emptyPlan();
  assert.throws(() => parsePlan({ ...valid, version: 2 }), /version 1/);
  assert.throws(() => parsePlan({ ...valid, completedCourses: ["cs5010"] }), /course code/);
  assert.throws(() => parsePlan({ ...valid, completedCredits: { "CS 5010": Number.NaN } }), /finite number/);
  assert.throws(() => parsePlan({ ...valid, completedCredits: { "CS 5010": Number.POSITIVE_INFINITY } }), /finite number/);
  assert.throws(() => parsePlan({ ...valid, completedCredits: { "CS 5010": 33 } }), /0 to 32/);
  assert.throws(
    () =>
      parsePlan({
        ...valid,
        semesters: [{ id: "bad id", name: "Fall 2026", type: "academic", courses: [] }],
      }),
    /semester.*id|ID/i,
  );
  assert.throws(
    () =>
      parsePlan({
        ...valid,
        semesters: [{ id: "fall", name: " Fall 2026", type: "academic", courses: [] }],
      }),
    /trimmed text/,
  );
  assert.throws(
    () =>
      parsePlan({
        ...valid,
        semesters: [{ id: "fall", name: "Fall 2026", type: "internship", courses: [] }],
      }),
    /academic.*coop/,
  );
});

test("parsePlan bounds arrays and requires unique semester IDs", () => {
  const valid = emptyPlan();
  assert.throws(
    () =>
      parsePlan({
        ...valid,
        semesters: [
          { id: "same", name: "Fall 2026", type: "academic", courses: [] },
          { id: "same", name: "Spring 2027", type: "academic", courses: [] },
        ],
      }),
    /duplicated/,
  );
  assert.throws(
    () =>
      parsePlan({
        ...valid,
        semesters: Array.from({ length: 33 }, (_, index) => ({
          id: `term-${index}`,
          name: `Term ${index}`,
          type: "academic",
          courses: [],
        })),
      }),
    /more than 32/,
  );
  assert.throws(
    () =>
      parsePlan({
        ...valid,
        semesters: [
          {
            id: "fall",
            name: "Fall",
            type: "academic",
            courses: Array.from({ length: 33 }, () => ({ code: "CS 5010" })),
          },
        ],
      }),
    /more than 32/,
  );
});

test("loadPlan returns parsed storage without writing or replacing it", () => {
  const saved = JSON.stringify(emptyPlan());
  const requestedKeys: string[] = [];
  const loaded = loadPlan({
    getItem(key: string) {
      requestedKeys.push(key);
      return key === STORAGE_KEY ? saved : null;
    },
  }, KEY);
  assert.deepEqual(requestedKeys, [V1_STORAGE_KEYS.plan, STORAGE_KEY]);
  assert.equal(loaded.error, null);
  assert.equal(loaded.raw, saved);
  assert.deepEqual(loaded.plan, emptyPlan());
});

test("loadPlan and parsePlanBackup route through migratePlan (D4)", () => {
  // The current schema is version 1, so migration is an identity pass-through;
  // the hook exists so the first schema bump has a place to migrate.
  assert.deepEqual(migratePlan({ version: 1 }), { version: 1 });
  const saved = JSON.stringify(emptyPlan());
  assert.deepEqual(loadPlan({ getItem: () => saved }, KEY).plan, emptyPlan());
  assert.deepEqual(parsePlanBackup(saved, BACKUP).plan, emptyPlan());
});

test("loadPlan safely recovers from absent, corrupt, and unavailable storage", () => {
  const absent = loadPlan({ getItem: (_key: string) => null }, KEY);
  assert.equal(absent.error, null);
  assert.equal(absent.raw, null);
  assert.deepEqual(absent.plan, emptyPlan());

  const corrupt = loadPlan({ getItem: (_key: string) => "{not-json" }, KEY);
  assert.match(corrupt.error ?? "", /Could not load/);
  assert.equal(corrupt.raw, "{not-json");
  assert.deepEqual(corrupt.plan, emptyPlan());

  const unavailable = loadPlan({
    getItem(_key: string): string | null {
      throw new Error("storage denied");
    },
  }, KEY);
  assert.match(unavailable.error ?? "", /storage denied/);
  assert.equal(unavailable.raw, null);
  assert.deepEqual(unavailable.plan, emptyPlan());
});

test("plan backup round-trips every version-1 plan field, including empty terms and unknown courses", () => {
  const plan = {
    version: 1 as const,
    completedCourses: ["CY 9999"],
    waivedCourses: ["CS 5010"],
    completedCredits: { "CY 9999": 3 },
    semesters: [
      { id: "empty", name: "Empty term", type: "academic" as const, courses: [] },
      { id: "coop", name: "Co-op", type: "coop" as const, courses: [{ code: "DS 9999", credits: 1 }] },
    ],
  };
  assert.deepEqual(parsePlanBackup(serializePlanBackup(plan, BACKUP), BACKUP).plan, plan);
});

test("a plan backup names its catalog key and catalog edition, and restores in the same program with no warning (#77)", () => {
  const plan: StudentPlan = { ...emptyPlan(), completedCourses: ["CS 5010"], completedCredits: { "CS 5010": 4 } };
  const text = serializePlanBackup(plan, BACKUP);
  const file = JSON.parse(text);
  assert.equal(file.catalogKey, KEY);
  assert.equal(file.edition, "2026-2027");
  assert.deepEqual(parsePlanBackup(text, BACKUP), { plan, warning: null });
});

test("restore refuses a backup of another program and gives the catalog key of that program, before it checks the plan (#77, #352)", () => {
  const other = "northeastern/cybersecurity-ms-429a5fa183";
  // The panel names that program in a link to its planner (#352), so the reason does not name it again.
  const refusal = { message: "This backup is for another program.", catalogKey: other };
  assert.throws(() => parsePlanBackup(serializePlanBackup(emptyPlan(), { key: other, edition: "2026-2027" }), BACKUP), refusal);
  // The plan of another program can have codes that this program does not accept. The program is the useful reason.
  const otherPlan = JSON.stringify({ ...emptyPlan(), catalogKey: other, completedCourses: ["not a code"] });
  assert.throws(() => parsePlanBackup(otherPlan, BACKUP), refusal);
});

test("restore refuses a backup of a program that this app does not have, gives one step, and no catalog key for a link (#352)", () => {
  // The known programs are in CATALOGS, so the check needs no catalog load.
  assert.throws(() => parsePlanBackup(JSON.stringify({ ...emptyPlan(), catalogKey: "nowhere/none" }), BACKUP), {
    message: "This backup is for a program that this app does not have (nowhere/none). Choose another backup file.",
    catalogKey: null,
  });
});

test("a backup of an older catalog edition restores with a warning that rules may have changed (#77)", () => {
  const plan: StudentPlan = { ...emptyPlan(), completedCourses: ["CS 5010"], completedCredits: { "CS 5010": 4 } };
  const older = serializePlanBackup(plan, { key: KEY, edition: "2025-2026" });
  assert.deepEqual(parsePlanBackup(older, BACKUP), {
    plan,
    warning: "This backup was made for the 2025-2026 catalog. This program uses the 2026-2027 catalog, so some rules may have changed.",
  });
  // While the catalog is not loaded, the edition of this program is not known, so there is nothing to compare.
  assert.deepEqual(parsePlanBackup(older, { key: KEY, edition: null }), { plan, warning: null });
});

test("a backup file from before #77 has only the plan, so it restores in any program with a note to check the program (#77)", () => {
  const plan: StudentPlan = { ...emptyPlan(), completedCourses: ["CS 5010"], completedCredits: { "CS 5010": 4 } };
  const legacy = JSON.stringify(plan);
  const note = "This backup does not name its program or catalog edition. Check that the plan is for this program.";
  assert.deepEqual(parsePlanBackup(legacy, BACKUP), { plan, warning: note });
  assert.deepEqual(parsePlanBackup(legacy, { key: "northeastern/cybersecurity-ms-429a5fa183", edition: "2026-2027" }), { plan, warning: note });
  assert.deepEqual(parsePlanBackup(legacy, { key: KEY, edition: null }), { plan, warning: note });
});

test("a backup made while the catalog was not loaded names no edition, so its restore says that rules may have changed (#77)", () => {
  const plan: StudentPlan = { ...emptyPlan(), completedCourses: ["CS 5010"], completedCredits: { "CS 5010": 4 } };
  const text = serializePlanBackup(plan, { key: KEY, edition: null });
  assert.equal(JSON.parse(text).catalogKey, KEY);
  assert.equal("edition" in JSON.parse(text), false);
  assert.deepEqual(parsePlanBackup(text, BACKUP), {
    plan,
    warning: "This backup does not name its catalog edition. This program uses the 2026-2027 catalog, so some rules may have changed.",
  });
  assert.deepEqual(parsePlanBackup(text, { key: KEY, edition: null }), { plan, warning: null });
});

/**
 * A backup file with a format error (#352): the message has plain words and one recovery step, with no field path.
 * `cause` keeps the detail for developers.
 */
function unreadable(detail: string | RegExp) {
  return (error: unknown) => error instanceof Error
    && error.message === "This file is not a plan backup that this app can read. Choose another backup file, or download a new backup from the program it belongs to."
    && error.cause instanceof Error && (typeof detail === "string" ? error.cause.message === detail : detail.test(error.cause.message));
}

test("restore checks the catalog key and the edition of a backup file like each plan field (#77, #352)", () => {
  const file = (fields: Record<string, unknown>) => JSON.stringify({ ...emptyPlan(), catalogKey: KEY, edition: "2026-2027", ...fields });
  // A catalog key is two catalog ids (SAFE_ID in lib/catalog.ts, 1 to 81 characters each) with a slash between them.
  const longId = `a${"-".repeat(80)}`;
  for (const catalogKey of [42, null, true, {}, [KEY], "", ` ${KEY}`, KEY.toUpperCase(), "northeastern", "northeastern/", "/program", "a/b/c", `${longId}b/x`, `x/${longId}b`]) {
    assert.throws(() => parsePlanBackup(file({ catalogKey }), BACKUP), unreadable(`Invalid saved plan at plan.catalogKey: expected a catalog key such as "${KEY}"`), JSON.stringify(catalogKey));
  }
  // The longest catalog key is valid, so it gets the refusal for a program that this app does not have.
  assert.throws(() => parsePlanBackup(file({ catalogKey: `${longId}/${longId}` }), BACKUP), /This backup is for a program that this app does not have/);
  for (const edition of [2026, null, true, {}, ["2026-2027"], "", " 2026-2027", "2026-2027 ", "x".repeat(101)]) {
    assert.throws(() => parsePlanBackup(file({ edition }), BACKUP), unreadable("Invalid saved plan at plan.edition: expected trimmed text from 1 to 100 characters"), JSON.stringify(edition));
  }
  const longest = "x".repeat(100);
  assert.equal(parsePlanBackup(file({ edition: longest }), BACKUP).warning, `This backup was made for the ${longest} catalog. This program uses the 2026-2027 catalog, so some rules may have changed.`);
  // A plan field gets the same plain words, with or without a catalog key.
  assert.throws(() => parsePlanBackup(file({ version: 2 }), BACKUP), unreadable("Invalid saved plan at plan.version: expected version 1"));
  assert.throws(() => parsePlanBackup(file({ completedCourses: ["not a code"] }), BACKUP), unreadable('Invalid saved plan at plan.completedCourses[0]: expected a course code such as "CS 5010"'));
  assert.throws(() => parsePlanBackup(JSON.stringify({ ...emptyPlan(), version: 2 }), BACKUP), unreadable("Invalid saved plan at plan.version: expected version 1"));
  assert.throws(() => parsePlanBackup("[]", BACKUP), unreadable("Invalid saved plan at plan: expected an object"));
});

test("a backup of a plan that fails its check gives plain words, and keeps the raw error as the cause (#352)", () => {
  // A student does not know a field path. The panel shows this message after "Backup could not be created:".
  assert.throws(() => serializePlanBackup({ ...emptyPlan(), completedCourses: ["not a code"] }, BACKUP), (error: unknown) => error instanceof Error
    && error.message === "This plan has data that this app cannot put in a backup file."
    && error.cause instanceof Error && error.cause.message === 'Invalid saved plan at plan.completedCourses[0]: expected a course code such as "CS 5010"');
});

test("blocked storage export downloads raw recovery data instead of an empty plan backup", () => {
  const emptyBackup = serializePlanBackup(emptyPlan(), BACKUP);
  const corruptStored = "{not-json";
  const recovery = createPlanBackupDownload({ blocked: true, plan: emptyPlan(), rawStored: corruptStored, catalog: BACKUP });
  assert.equal(recovery.kind, "recovery");
  assert.equal(recovery.filename, PLAN_RECOVERY_FILENAME);
  assert.equal(recovery.mimeType, "text/plain");
  assert.equal(recovery.body, corruptStored);
  assert.notEqual(recovery.body, emptyBackup);
  assert.match(recovery.message, /recovery copy|not a validated plan backup/i);

  assert.throws(
    () => createPlanBackupDownload({ blocked: true, plan: emptyPlan(), rawStored: null, catalog: BACKUP }),
    /empty on-screen plan/i,
  );
  assert.throws(
    () => createPlanBackupDownload({ blocked: true, plan: emptyPlan(), rawStored: "", catalog: BACKUP }),
    /empty on-screen plan/i,
  );
});

test("healthy persistence still exports a validated in-memory plan backup", () => {
  const plan = {
    ...emptyPlan(),
    completedCourses: ["CS 5010"],
    semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic" as const, courses: [{ code: "CS 5800", credits: 4 }] }],
  };
  const download = createPlanBackupDownload({ blocked: false, plan, rawStored: "{ignored", catalog: BACKUP });
  assert.equal(download.kind, "backup");
  assert.equal(download.filename, PLAN_BACKUP_FILENAME);
  assert.equal(download.mimeType, "application/json");
  assert.deepEqual(parsePlanBackup(download.body, BACKUP).plan, plan);
  assert.match(download.message, /Backup downloaded/);
});

test("catalog loading is not an outage and keeps Restore disabled without an ack card", () => {
  assert.equal(isCatalogOutage({ hydrated: true, catalogAvailable: false, catalogBusy: true }), false);
  assert.equal(
    canRestorePlanBackup({
      hydrated: true,
      catalogAvailable: false,
      catalogBusy: true,
      acknowledgedOutageRestore: false,
    }),
    false,
  );
  assert.equal(
    canRestorePlanBackup({
      hydrated: true,
      catalogAvailable: false,
      catalogBusy: true,
      acknowledgedOutageRestore: true,
    }),
    false,
  );
});

test("catalog-outage restore stays gated until the current plan is acknowledged", () => {
  assert.equal(isCatalogOutage({ hydrated: true, catalogAvailable: false, catalogBusy: false }), true);
  assert.equal(isCatalogOutage({ hydrated: true, catalogAvailable: true, catalogBusy: false }), false);
  assert.equal(isCatalogOutage({ hydrated: false, catalogAvailable: false, catalogBusy: false }), false);
  assert.equal(
    canRestorePlanBackup({
      hydrated: true,
      catalogAvailable: true,
      catalogBusy: false,
      acknowledgedOutageRestore: false,
    }),
    true,
  );
  assert.equal(
    canRestorePlanBackup({
      hydrated: true,
      catalogAvailable: true,
      catalogBusy: true,
      acknowledgedOutageRestore: false,
    }),
    true,
  );
  assert.equal(
    canRestorePlanBackup({
      hydrated: true,
      catalogAvailable: false,
      catalogBusy: false,
      acknowledgedOutageRestore: false,
    }),
    false,
  );
  assert.equal(
    canRestorePlanBackup({
      hydrated: true,
      catalogAvailable: false,
      catalogBusy: false,
      acknowledgedOutageRestore: true,
    }),
    true,
  );
  assert.equal(
    canRestorePlanBackup({
      hydrated: false,
      catalogAvailable: true,
      catalogBusy: false,
      acknowledgedOutageRestore: true,
    }),
    false,
  );
});

test("plan summary lists terms and recorded courses for outage restore visibility", () => {
  const plan = {
    version: 1 as const,
    completedCourses: ["CS 5010"],
    waivedCourses: ["CS 5004"],
    completedCredits: { "CS 5010": 4 },
    semesters: [
      { id: "fall-2026", name: "Fall 2026", type: "academic" as const, courses: [{ code: "CS 5800", credits: 4 }] },
      { id: "spring-2027", name: "Spring 2027", type: "academic" as const, courses: [] },
    ],
  };
  const summary = summarizePlan(plan);
  assert.equal(summary.termCount, 2);
  assert.equal(summary.plannedCourseCount, 1);
  assert.equal(summary.completedCount, 1);
  assert.equal(summary.waivedCount, 1);
  assert.deepEqual(summary.terms[0].courseCodes, ["CS 5800"]);
  assert.deepEqual(summary.terms[1].courseCodes, []);
  assert.deepEqual(summary.completedCourses, ["CS 5010"]);
  assert.deepEqual(summary.waivedCourses, ["CS 5004"]);
});

test("backup parsing rejects invalid JSON and oversized text before a restore can begin", () => {
  assert.throws(() => parsePlanBackup("not json", BACKUP), unreadable(/is not valid JSON/));
  assert.throws(() => parsePlanBackup(" ".repeat(1_000_001), BACKUP), /too large/i);
  assert.throws(() => parsePlanBackup("é".repeat(500_001), BACKUP), /too large/i);
});

test("restore writes the validated replacement before returning it to the UI", () => {
  const replacement = { ...emptyPlan(), semesters: [] };
  const first = memoryStorage();
  const restored = restorePlan(first, replacement, KEY);
  assert.deepEqual(restored, replacement);
  assert.deepEqual(JSON.parse(first.map.get(STORAGE_KEY)!), replacement);

  assert.throws(
    () => restorePlan({ ...memoryStorage(), setItem: () => { throw new Error("storage denied"); } }, replacement, KEY),
    /storage denied/,
  );

  const rejected = memoryStorage();
  assert.throws(() => restorePlan(rejected, { ...replacement, version: 2 }, KEY), /version 1/);
  assert.deepEqual(rejected.writes, []);

  const storage = memoryStorage();
  restorePlan(storage, replacement, KEY);
  restorePlan(storage, { ...replacement, completedCourses: ["CS 5010"] }, KEY);
  assert.deepEqual(JSON.parse(storage.map.get(STORAGE_KEY)!).completedCourses, ["CS 5010"]);
});

test("a v1 plan migrates to its catalog key with no loss and the same audit (#69)", () => {
  const v1: StudentPlan = {
    ...emptyPlan(),
    completedCourses: ["CS 5010"],
    waivedCourses: ["CS 5004"],
    completedCredits: { "CS 5010": 4 },
    semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 5800" }, { code: "CS 5200", credits: 4 }] }],
  };
  const v1Text = JSON.stringify(v1);
  const storage = memoryStorage({ [V1_STORAGE_KEYS.plan]: v1Text });

  // Load reads the v1 plan and writes nothing.
  const loaded = loadPlan(storage, KEY);
  assert.equal(loaded.error, null);
  assert.deepEqual(loaded.plan, v1);
  assert.deepEqual(storage.writes, []);
  assert.equal(storage.map.get(V1_STORAGE_KEYS.plan), v1Text);
  assert.deepEqual(validatePlan(loaded.plan, seattle), validatePlan(v1, seattle));

  // Save writes v2, reads it back, then removes v1.
  savePlan(storage, loaded.plan, KEY);
  assert.deepEqual(storage.writes, [`set ${STORAGE_KEY}`, `remove ${V1_STORAGE_KEYS.plan}`]);
  assert.deepEqual(JSON.parse(storage.map.get(STORAGE_KEY)!), v1);
  assert.equal(storage.map.has(V1_STORAGE_KEYS.plan), false);
  assert.deepEqual(loadPlan(storage, KEY).plan, v1);
});

test("the v1 plan stays when the v2 save fails or does not read back (#69)", () => {
  const v1Text = JSON.stringify({ ...emptyPlan(), completedCourses: ["CS 5010"] });
  const denied = { ...memoryStorage({ [V1_STORAGE_KEYS.plan]: v1Text }), setItem: () => { throw new Error("QuotaExceededError"); } };
  assert.throws(() => savePlan(denied, emptyPlan(), KEY), /QuotaExceededError/);
  assert.equal(denied.map.get(V1_STORAGE_KEYS.plan), v1Text);

  const dropped = memoryStorage({ [V1_STORAGE_KEYS.plan]: v1Text });
  dropped.setItem = () => {}; // The browser ignores the write.
  assert.throws(() => savePlan(dropped, emptyPlan(), KEY), /did not keep/);
  assert.equal(dropped.map.get(V1_STORAGE_KEYS.plan), v1Text);
});

test("a corrupt v1 plan keeps the recovery behaviour: no write, raw text kept (#69)", () => {
  const storage = memoryStorage({ [V1_STORAGE_KEYS.plan]: "{not-json" });
  const loaded = loadPlan(storage, KEY);
  assert.match(loaded.error ?? "", /Could not load/);
  assert.equal(loaded.raw, "{not-json");
  assert.deepEqual(storage.writes, []);
  assert.equal(createPlanBackupDownload({ blocked: true, plan: loaded.plan, rawStored: loaded.raw, catalog: BACKUP }).body, "{not-json");
});

test("a v1 plan beside a v2 plan is newer, so it wins and the next save migrates it (#69 review)", () => {
  // A save removes v1 after the v2 read-back. So a v1 plan beside a v2 plan was written later,
  // by a page that still runs the v1 code (a tab opened before the deploy, or a rollback).
  const v2: StudentPlan = { ...emptyPlan(), completedCourses: ["CS 5800"] };
  const newer: StudentPlan = { ...emptyPlan(), completedCourses: ["CS 5010"] };
  const storage = memoryStorage({ [V1_STORAGE_KEYS.plan]: JSON.stringify(newer), [STORAGE_KEY]: JSON.stringify(v2) });
  assert.deepEqual(loadPlan(storage, KEY).plan, newer);
  assert.deepEqual(storage.writes, []);
  assert.deepEqual(loadPlan(storage, "neu-other/program").plan, emptyPlan());
  savePlan(storage, loadPlan(storage, KEY).plan, KEY);
  assert.deepEqual(JSON.parse(storage.map.get(STORAGE_KEY)!), newer);
  assert.equal(storage.map.has(V1_STORAGE_KEYS.plan), false);
});

test("an old page that writes v1 after the migration loses no edit (#69 review)", () => {
  const storage = memoryStorage({ [V1_STORAGE_KEYS.plan]: JSON.stringify(emptyPlan()) });
  // New tab: load, then the hydration autosave migrates to v2.
  savePlan(storage, loadPlan(storage, KEY).plan, KEY);
  assert.equal(storage.map.has(V1_STORAGE_KEYS.plan), false);
  // Old tab (v1 code) still open: its next autosave writes only v1.
  const oldTabEdit: StudentPlan = { ...emptyPlan(), completedCourses: ["CS 5010"], waivedCourses: ["CS 5004"] };
  storage.setItem(V1_STORAGE_KEYS.plan, JSON.stringify(oldTabEdit));
  // A reload of the new code shows the old tab's edit, and its save keeps it.
  const reloaded = loadPlan(storage, KEY);
  assert.deepEqual(reloaded.plan, oldTabEdit);
  savePlan(storage, reloaded.plan, KEY);
  assert.deepEqual(JSON.parse(storage.map.get(STORAGE_KEY)!), oldTabEdit);
});

test("a corrupt v1 plan beside a v2 plan blocks the load and keeps both texts (#69 review)", () => {
  const v2Text = JSON.stringify({ ...emptyPlan(), completedCourses: ["CS 5800"] });
  const storage = memoryStorage({ [V1_STORAGE_KEYS.plan]: "{not-json", [STORAGE_KEY]: v2Text });
  const loaded = loadPlan(storage, KEY);
  assert.match(loaded.error ?? "", /Could not load/);
  assert.equal(loaded.raw, "{not-json");
  assert.deepEqual(storage.writes, []);
  assert.equal(storage.map.get(STORAGE_KEY), v2Text);
});

test("an oversized v1 plan blocks the load and is not written (#69 review)", () => {
  const huge = JSON.stringify({ ...emptyPlan(), completedCourses: Array.from({ length: 400 }, (_, i) => `CS ${5000 + i}`) });
  const storage = memoryStorage({ [V1_STORAGE_KEYS.plan]: huge });
  const loaded = loadPlan(storage, KEY);
  assert.match(loaded.error ?? "", /Could not load/);
  assert.equal(loaded.raw, huge);
  assert.deepEqual(storage.writes, []);
});

test("every v1 preference migrates without loss: v1 is removed only after the v2 read-back (#69 review)", () => {
  for (const name of Object.keys(V1_STORAGE_KEYS) as (keyof typeof V1_STORAGE_KEYS)[]) {
    const v1 = `{"value":"${name}"}`;
    const storage = memoryStorage({ [V1_STORAGE_KEYS[name]]: v1 });
    assert.equal(readCatalogValue(storage, name, KEY), v1, name);
    assert.deepEqual(storage.writes, [], name);
    writeCatalogValue(storage, name, KEY, v1);
    assert.deepEqual(storage.writes, [`set coursesplanner:v2:${KEY}:${name}`, `remove ${V1_STORAGE_KEYS[name]}`], name);
    assert.equal(readCatalogValue(storage, name, KEY), v1, name);

    const full = { ...memoryStorage({ [V1_STORAGE_KEYS[name]]: v1 }), setItem: () => { throw new Error("QuotaExceededError"); } };
    assert.throws(() => writeCatalogValue(full, name, KEY, "next"), /Quota/);
    assert.equal(full.map.get(V1_STORAGE_KEYS[name]), v1, name);
  }
});

test("per-program preferences fall back to v1 and drop it on the next write or reset (#69)", () => {
  const storage = memoryStorage({ [V1_STORAGE_KEYS["career-target"]]: "ml", [V1_STORAGE_KEYS.pathways]: "[]" });
  assert.equal(readCatalogValue(storage, "career-target", KEY), "ml");
  assert.equal(readCatalogValue(storage, "career-target", "other/program"), null);
  writeCatalogValue(storage, "career-target", KEY, "systems");
  assert.equal(readCatalogValue(storage, "career-target", KEY), "systems");
  assert.equal(storage.map.has(V1_STORAGE_KEYS["career-target"]), false);
  // A reset must not bring the v1 value back.
  writeCatalogValue(storage, "pathways", KEY, null);
  assert.equal(readCatalogValue(storage, "pathways", KEY), null);
});

test("the remembered catalog key accepts known keys and old ids only (#69)", () => {
  assert.equal(rememberedCatalogKey(memoryStorage()), KEY);
  assert.equal(rememberedCatalogKey(memoryStorage({ [CATALOG_KEY_PREFERENCE]: KEY })), KEY);
  assert.equal(rememberedCatalogKey(memoryStorage({ [CATALOG_KEY_PREFERENCE]: "neu-mscs-seattle" })), KEY);
  assert.equal(rememberedCatalogKey(memoryStorage({ [CATALOG_KEY_PREFERENCE]: "nope/nope" })), KEY);
  assert.equal(rememberedCatalogKey({ getItem: () => { throw new Error("denied"); } }), KEY);
});

test("addableLineCourses keeps program courses and skips externals, unknowns, and recorded codes", () => {
  const courses = [
    { code: "CS 5010", requirementType: "core", credits: 4 },
    { code: "CS 5500", requirementType: "core", credits: 4 },
    { code: "CS 5004", requirementType: "external", credits: 4 },
  ];
  assert.deepEqual(
    addableLineCourses(["CS 5010", "CS 5500", "CS 5004", "CS 9999", "CS 5500"], courses, ["CS 5010"]),
    [{ code: "CS 5500", credits: 4 }],
  );
});

test("appendCoursesToSemester inserts remaining line courses and refuses a missing or full term", () => {
  const plan = emptyPlan();
  plan.semesters[0] = { ...plan.semesters[0], courses: [{ code: "CS 5800" }] };
  const added = appendCoursesToSemester(plan, "fall-2026", [{ code: "CS 5500", credits: 4 }]);
  assert.equal(added.ok, true);
  if (added.ok) {
    assert.deepEqual(added.added, ["CS 5500"]);
    assert.equal(added.semesterName, "Fall 2026");
    assert.deepEqual(added.plan.semesters[0].courses, [{ code: "CS 5800" }, { code: "CS 5500", credits: 4 }]);
    assert.deepEqual(plan.semesters[0].courses, [{ code: "CS 5800" }]);
  }

  const recorded = recordedCourseCodes(added.ok ? added.plan : plan);
  assert.equal(recorded.has("CS 5800"), true);
  assert.equal(recorded.has("CS 5500"), true);

  assert.equal(appendCoursesToSemester(plan, "missing-term", [{ code: "CS 5500", credits: 4 }]).ok, false);
  assert.equal(appendCoursesToSemester(plan, "fall-2026", []).ok, false);

  const full = emptyPlan();
  full.semesters[0] = {
    ...full.semesters[0],
    courses: Array.from({ length: 32 }, (_, index) => ({ code: `CS ${String(5000 + index).padStart(4, "0")}` })),
  };
  const capacity = appendCoursesToSemester(full, "fall-2026", [{ code: "CS 5800", credits: 4 }]);
  assert.equal(capacity.ok, false);
  if (!capacity.ok) assert.equal(capacity.reason, "capacity");
});

const seattle = JSON.parse(readFileSync(path.join(process.cwd(), "data", "catalog.json"), "utf8")) as Catalog;

function withCourses(plan: ReturnType<typeof emptyPlan>, updates: Record<string, { code: string; credits?: number }[]>) {
  return {
    ...plan,
    semesters: plan.semesters.map((semester) =>
      Object.prototype.hasOwnProperty.call(updates, semester.id)
        ? { ...semester, courses: updates[semester.id]! }
        : semester,
    ),
  };
}

test("moveCourseToSemester relocates a course and refuses missing or full terms", () => {
  const start = withCourses(emptyPlan(), { "fall-2026": [{ code: "CS 5800", credits: 4 }] });
  const moved = moveCourseToSemester(start, "CS 5800", "fall-2026", "spring-2027");
  assert.equal(moved.ok, true);
  if (moved.ok) {
    assert.deepEqual(moved.plan.semesters[0].courses, []);
    assert.deepEqual(moved.plan.semesters[1].courses, [{ code: "CS 5800", credits: 4 }]);
    assert.deepEqual(start.semesters[0].courses, [{ code: "CS 5800", credits: 4 }]);
  }
  assert.equal(moveCourseToSemester(start, "CS 5800", "fall-2026", "fall-2026").ok, false);
  assert.equal(moveCourseToSemester(start, "CS 5800", "fall-2026", "missing").ok, false);
});

test("suggestedPrerequisiteFix moves a later hard prereq earlier", () => {
  const plan = withCourses(emptyPlan(), {
    "fall-2027": [{ code: "CS 6140", credits: 4 }],
    "spring-2028": [{ code: "CS 5800", credits: 4 }],
  });
  const progress = validatePlan(plan, seattle);
  const issue = progress.issues.find((item) => item.kind === "prerequisite" && item.courseCode === "CS 6140");
  assert.ok(issue);
  assert.equal(progress.satisfied, false);
  const fix = suggestedPrerequisiteFix(issue!, plan, addableProgramCodes(seattle.courses));
  assert.equal(fix?.suggestion, "move CS 5800 earlier");
  assert.deepEqual(fix?.action, { type: "move", fromId: "spring-2028", toId: "spring-2027" });
  const applied = applyPrerequisiteFix(plan, fix!, seattle.courses);
  assert.equal(applied.ok, true);
  if (applied.ok) {
    const next = validatePlan(applied.plan, seattle);
    assert.equal(next.issues.some((item) => item.kind === "prerequisite" && item.courseCode === "CS 6140"), false);
    assert.ok(applied.plan.semesters.find((semester) => semester.id === "spring-2027")?.courses.some((course) => course.code === "CS 5800"));
  }
});

test("suggestedPrerequisiteFix adds a missing hard prereq to the previous academic term", () => {
  const plan = withCourses(emptyPlan(), { "fall-2027": [{ code: "CS 6140", credits: 4 }] });
  const issue = validatePlan(plan, seattle).issues.find((item) => item.kind === "prerequisite" && item.courseCode === "CS 6140");
  assert.ok(issue);
  const fix = suggestedPrerequisiteFix(issue!, plan, addableProgramCodes(seattle.courses));
  assert.equal(fix?.suggestion, "add CS 5800 to Spring 2027");
  assert.deepEqual(fix?.action, { type: "add", toId: "spring-2027" });
  const applied = applyPrerequisiteFix(plan, fix!, seattle.courses);
  assert.equal(applied.ok, true);
  if (applied.ok) {
    assert.ok(applied.plan.semesters.find((semester) => semester.id === "spring-2027")?.courses.some((course) => course.code === "CS 5800"));
    assert.equal(validatePlan(applied.plan, seattle).issues.some((item) => item.kind === "prerequisite" && item.courseCode === "CS 6140"), false);
  }
});

test("known catalog hard prerequisites cannot silently satisfy a plan", () => {
  const plan = withCourses(emptyPlan(), { "fall-2027": [{ code: "CS 6140", credits: 4 }] });
  const progress = validatePlan(plan, seattle);
  assert.equal(progress.satisfied, false);
  assert.ok(progress.issues.some((issue) => issue.kind === "prerequisite" && issue.courseCode === "CS 6140" && issue.relatedCourses.includes("CS 5800")));
});

test("a blocked course in the first academic term has no earlier-semester Apply suggestion", () => {
  const plan = withCourses(emptyPlan(), { "fall-2026": [{ code: "CS 6140", credits: 4 }] });
  const issue = validatePlan(plan, seattle).issues.find((item) => item.kind === "prerequisite" && item.courseCode === "CS 6140");
  assert.ok(issue);
  assert.equal(suggestedPrerequisiteFix(issue!, plan, addableProgramCodes(seattle.courses)), null);
});

test("queued Apply and move keep both mutations when each helper uses the latest plan", () => {
  const start = withCourses(emptyPlan(), {
    "fall-2026": [{ code: "CS 5010", credits: 4 }],
    "fall-2027": [{ code: "CS 6140", credits: 4 }],
    "spring-2028": [{ code: "CS 5800", credits: 4 }],
  });
  const issue = validatePlan(start, seattle).issues.find((item) => item.kind === "prerequisite" && item.courseCode === "CS 6140");
  assert.ok(issue);
  const fix = suggestedPrerequisiteFix(issue!, start, addableProgramCodes(seattle.courses));
  assert.deepEqual(fix?.action, { type: "move", fromId: "spring-2028", toId: "spring-2027" });

  const appliedFromStart = applyPrerequisiteFix(start, fix!, seattle.courses);
  const movedFromStart = moveCourseToSemester(start, "CS 5010", "fall-2026", "spring-2027");
  assert.equal(appliedFromStart.ok, true);
  assert.equal(movedFromStart.ok, true);
  if (movedFromStart.ok) {
    assert.equal(movedFromStart.plan.semesters.find((semester) => semester.id === "spring-2027")?.courses.some((course) => course.code === "CS 5800"), false);
    assert.ok(movedFromStart.plan.semesters.find((semester) => semester.id === "spring-2028")?.courses.some((course) => course.code === "CS 5800"));
  }

  let plan = start;
  const applyQueued = (update: (current: typeof start) => typeof start) => {
    plan = update(plan);
  };
  applyQueued((current) => {
    const result = applyPrerequisiteFix(current, fix!, seattle.courses);
    return result.ok ? result.plan : current;
  });
  applyQueued((current) => {
    const result = moveCourseToSemester(current, "CS 5010", "fall-2026", "spring-2027");
    return result.ok ? result.plan : current;
  });
  assert.ok(plan.semesters.find((semester) => semester.id === "spring-2027")?.courses.some((course) => course.code === "CS 5800"));
  assert.ok(plan.semesters.find((semester) => semester.id === "spring-2027")?.courses.some((course) => course.code === "CS 5010"));
  assert.equal(plan.semesters.find((semester) => semester.id === "fall-2026")?.courses.some((course) => course.code === "CS 5010"), false);
  assert.equal(plan.semesters.find((semester) => semester.id === "spring-2028")?.courses.some((course) => course.code === "CS 5800"), false);
});

test("queued Apply helpers keep both independent adds instead of the stale last write", () => {
  const start = withCourses(emptyPlan(), {
    "fall-2027": [{ code: "CS 6140", credits: 4 }],
    "spring-2028": [{ code: "CS 6510", credits: 4 }],
  });
  const issues = validatePlan(start, seattle).issues;
  const machineLearning = issues.find((item) => item.kind === "prerequisite" && item.courseCode === "CS 6140");
  const software = issues.find((item) => item.kind === "prerequisite" && item.courseCode === "CS 6510");
  assert.ok(machineLearning);
  assert.ok(software);
  const addable = addableProgramCodes(seattle.courses);
  const machineLearningFix = suggestedPrerequisiteFix(machineLearning!, start, addable);
  const softwareFix = suggestedPrerequisiteFix(software!, start, addable);
  assert.deepEqual(machineLearningFix?.action, { type: "add", toId: "spring-2027" });
  assert.equal(machineLearningFix?.relatedCode, "CS 5800");
  assert.ok(softwareFix?.action.type === "add");

  const firstFromStart = applyPrerequisiteFix(start, machineLearningFix!, seattle.courses);
  const secondFromStart = applyPrerequisiteFix(start, softwareFix!, seattle.courses);
  assert.equal(firstFromStart.ok, true);
  assert.equal(secondFromStart.ok, true);
  if (secondFromStart.ok) {
    assert.equal(secondFromStart.plan.semesters.find((semester) => semester.id === "spring-2027")?.courses.some((course) => course.code === "CS 5800"), false);
  }

  let plan = start;
  for (const fix of [machineLearningFix!, softwareFix!]) {
    const result = applyPrerequisiteFix(plan, fix, seattle.courses);
    plan = result.ok ? result.plan : plan;
  }
  assert.ok(plan.semesters.find((semester) => semester.id === "spring-2027")?.courses.some((course) => course.code === "CS 5800"));
  assert.ok(plan.semesters.some((semester) => semester.courses.some((course) => course.code === softwareFix!.relatedCode)));
});

test("planner-board Apply and move pass the setPlan current plan into helpers", () => {
  const source = readFileSync(path.join(process.cwd(), "components", "planner-board.tsx"), "utf8");
  assert.equal(source.includes("setPlan(applied.plan)"), false);
  assert.equal(source.includes("setPlan(result.plan)"), false);
  assert.equal((source.match(/applyPrerequisiteFix\(current,/g) ?? []).length, 2);
  assert.equal((source.match(/moveCourseToSemester\(current,/g) ?? []).length, 1);
});

test("suggestedPrerequisiteFix does not suggest Apply into a full term", () => {
  const fillers = Array.from({ length: MAX_COURSES_PER_SEMESTER }, (_, index) => ({ code: `CS ${5100 + index}`, credits: 4 }));
  const plan = withCourses(emptyPlan(), {
    "spring-2027": fillers,
    "fall-2027": [{ code: "CS 6140", credits: 4 }],
  });
  const issue = validatePlan(plan, seattle).issues.find((item) => item.kind === "prerequisite" && item.courseCode === "CS 6140");
  assert.ok(issue);
  assert.equal(suggestedPrerequisiteFix(issue!, plan, addableProgramCodes(seattle.courses)), null);
});
