// After a retry in the roadmap selector, keyboard focus has a place to go (#156), and the status line says what happens in plain words (#220).
// React's client renderer runs the real selector, and the real /api/roadmaps handler answers from a temp copy of the published files.
import { strict as assert } from "node:assert";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { NextRequest } from "next/server";

import { handleRoadmapsRequest } from "../app/api/roadmaps/route";
import { RoadmapSelector } from "../components/roadmap-selector";
import { createFakeDom, type FakeElement } from "./fake-dom";
import { PROGRAMS, publishedCopy } from "./published-copy";

type OpenRequest = { url: string; resolve: (response: Response) => void; reject: (error: Error) => void };
const failure = new TypeError("Failed to fetch");
/** A Cloudflare error page, such as a 502 or a Worker over its CPU limit, is HTML, not JSON. */
const errorPage = () => new Response("<!DOCTYPE html><html><head><title>502 Bad Gateway</title></head><body>Bad gateway</body></html>", { status: 502, headers: { "content-type": "text/html" } });
/** A 200 answer with body null. The server was reached, but the answer is not a list or a roadmap (#224 U2). */
const nullAnswer = () => new Response("null", { status: 200, headers: { "content-type": "application/json" } });
/** The server answers 200, but the connection drops while the body downloads: response.json() rejects with a TypeError (review 2026-12-16 0131, F1). */
const droppedBody = () => new Response(new ReadableStream({ start(controller) { controller.error(new TypeError("network error")); } }), { status: 200, headers: { "content-type": "application/json" } });
/** A 200 answer that is JSON but has no list or roadmap fields (review 2026-12-16 0131, F2). */
const emptyObject = () => new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
const UNREACHABLE = "Could not reach the server. Check your connection and retry.";
const UNREADABLE = "The server sent an answer that could not be read. Wait a minute, then retry.";
/** The next step after a retry that failed again, for example on a server bug that a wait does not fix (#236 U2). */
const LATER = "If this continues, try again later.";

/** node:test fails a test on an unhandled rejection with its own process listener. Hold that listener back in one test, and keep the reasons. */
function unhandledRejections(t: TestContext): unknown[] {
  const reasons: unknown[] = [];
  const runner = process.listeners("unhandledRejection");
  const keep = (reason: unknown) => { reasons.push(reason); };
  process.removeAllListeners("unhandledRejection").on("unhandledRejection", keep);
  t.after(() => {
    process.off("unhandledRejection", keep);
    for (const listener of runner) process.on("unhandledRejection", listener);
  });
  return reasons;
}

/** The selector in a fake DOM. fetch is the system boundary: each request stays open until the test fails it or answers it.
 *  `map` is the parent's part of onRoadmapChange. */
async function selectorPage(t: TestContext, map: (roadmap: unknown) => void = () => {}) {
  const rootDir = await publishedCopy();
  t.after(() => rm(rootDir, { recursive: true, force: true }));
  const { document, window } = createFakeDom();
  const requests: OpenRequest[] = [];
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, document: globals.document, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(globals, { window, document, IS_REACT_ACT_ENVIRONMENT: true, fetch: (url: string) => new Promise<Response>((resolve, reject) => { requests.push({ url, resolve, reject }); }) });
  const logged: unknown[][] = [];
  t.mock.method(console, "error", (...args: unknown[]) => { logged.push(args); });

  const find = (match: (element: FakeElement) => boolean) => [...document.elements()].find(match);
  const busy = () => find((element) => element.nodeName === "DETAILS")?.getAttribute("aria-busy") === "true";
  /** Fail the oldest open request, answer it with the real handler, an HTML error page or a 200 with body null. Then wait until the selector is not busy. */
  const settle = async (outcome: "fail" | "answer" | "error page" | "null" | "dropped body" | "empty object") => {
    const request = requests.shift();
    assert.ok(request, "the selector sent a request");
    const response = outcome === "answer" ? await handleRoadmapsRequest(new NextRequest(new URL(request.url, "http://localhost")), rootDir)
      : outcome === "error page" ? errorPage() : outcome === "null" ? nullAnswer()
      : outcome === "dropped body" ? droppedBody() : outcome === "empty object" ? emptyObject() : undefined;
    await act(async () => {
      if (response) request.resolve(response);
      else request.reject(failure);
    });
    // The selector reads the response body in later tasks. React changes the DOM only when an act ends, so wait outside act.
    for (let tries = 0; tries < 200 && busy(); tries += 1) await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
    assert.ok(!busy(), "the load ends");
  };
  const press = async (label: string) => {
    const button = find((element) => element.nodeName === "BUTTON" && element.textContent.trim() === label);
    assert.ok(button, `the selector offers ${label}`);
    button.focus(); // A keyboard user presses the button.
    await act(async () => button.click());
  };
  /** A keyboard user picks an option of a select. */
  const choose = async (id: string, value: string) => {
    const select = document.getElementById(id);
    assert.ok(select, `the selector has #${id}`);
    select.focus();
    Object.assign(select, { value });
    await act(async () => select.dispatch("change"));
  };
  // Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree. Name the focused node instead.
  const focused = () => `${document.activeElement.nodeName} "${document.activeElement.textContent}"`;

  const roadmaps: unknown[] = [];
  const root = createRoot(document.body.appendChild(document.createElement("main")) as unknown as Element);
  // Unmount before the globals go back, also after a failed assert, so no effect runs against a restored document (review 2026-12-14 0131).
  t.after(async () => { await act(async () => root.unmount()); Object.assign(globals, saved); });
  await act(async () => root.render(createElement(RoadmapSelector, { onRoadmapChange: (roadmap) => { roadmaps.push(roadmap); map(roadmap); } })));
  return { document, rootDir, root, logged, find, settle, press, choose, focused, roadmaps, requests };
}

/** Georgia Tech gets the crawl config of Northeastern and a published program, but no program list.
 *  So the list gives a second university "Unavailable", with the lost-file reason (#151, #186). */
async function loseGeorgiaTechList(rootDir: string): Promise<void> {
  const directoryFile = path.join(rootDir, "catalog-service", "universities.json");
  const directory = JSON.parse(await readFile(directoryFile, "utf8")) as Record<string, unknown>[];
  const northeastern = directory.find((entry) => entry.id === "northeastern");
  const georgiaTech = directory.find((entry) => entry.id === "georgia-tech");
  assert.ok(northeastern && georgiaTech, "the directory lists Northeastern and Georgia Tech");
  Object.assign(georgiaTech, { support: "supported", enabled: true, crawl: northeastern.crawl });
  await writeFile(directoryFile, JSON.stringify(directory));
  const publishedFile = path.join(rootDir, "data", "published.json");
  await writeFile(publishedFile, JSON.stringify([...JSON.parse(await readFile(publishedFile, "utf8")), "georgia-tech/computer-science-ms"]));
}
/** The middle of the lost-program-list text of one university. */
const lost = (university: string) => `to load programs for ${university}: The program list (programs.json) is missing.`;

test("after Retry loading universities, focus moves to the status line while the list loads, stays there when the retry fails, and moves to the University select when the list lands (#156, #220, #236)", async (t) => {
  const { document, root, logged, find, settle, press, focused } = await selectorPage(t);
  await settle("fail");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  // A retry moves focus to the status region of the line: focus is on the live region itself, a status node (#220).
  const region = find((element) => element.getAttribute("role") === "status");
  assert.ok(region && status.contains(region), "the status line has a status region");
  assert.match(status.textContent, /^Unable to load universities: Could not reach the server\. Check your connection and retry\. /, "the first load fails");

  await press("Retry loading universities");
  // The button goes away while the list loads. The fake DOM focuses a div only with tabindex -1, so this also checks that the
  // status line stays out of the Tab order.
  assert.equal(status.textContent, "Loading universities…");
  assert.ok(document.activeElement === region, `focus moves to the status line, not to ${focused()}`);

  await settle("fail");
  const error = find((element) => element.getAttribute("class") === "roadmap-selector-error");
  assert.equal(error?.textContent, `Still unable to load universities: ${UNREACHABLE} ${LATER} Retry loading universities`, "the retry fails");
  // The error is not a focus target: a span with tabindex is a generic with a name, and the live region already reads it (#220).
  assert.equal(error?.getAttribute("tabindex"), null, "the error text takes no focus");
  assert.ok(document.activeElement === region, `focus stays on the status line, not on ${focused()}`);

  // A good retry, the common case: the list lands, so the University select is ready for a choice.
  await press("Retry loading universities");
  await settle("answer");
  assert.equal(status.textContent, "Select a university to browse its ready programs.");
  assert.ok(document.activeElement === document.getElementById("roadmap-university"), `focus moves to the University select, not to ${focused()}`);
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), [], "nothing is logged as an error");
  await act(async () => root.unmount());
});

test("after Retry loading programs for a lost program list, focus moves to the status line, stays there while the file is lost, and moves to the University select when it is back (#156, #220, #236)", async (t) => {
  const { document, rootDir, root, logged, find, settle, press, focused } = await selectorPage(t);
  // The published program list of Northeastern is lost, so the list lands with Northeastern "Unavailable" (#186).
  const programsFile = path.join(rootDir, PROGRAMS);
  const programs = await readFile(programsFile, "utf8");
  await rm(programsFile);
  await settle("answer");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  // A retry moves focus to the status region of the line: focus is on the live region itself, a status node (#220).
  const region = find((element) => element.getAttribute("role") === "status");
  assert.ok(region && status.contains(region), "the status line has a status region");
  const lost = "Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading programs";
  assert.equal(status.textContent, lost);

  await press("Retry loading programs");
  // The retry reloads the university list, and with it the program list of each university. The text uses the noun of the button (#220).
  assert.equal(status.textContent, "Loading programs…");
  assert.ok(document.activeElement === region, `focus moves to the status line, not to ${focused()}`);

  // The file is still lost, so the retry gives the same cause. The text says "Still unable", so the press shows (#236).
  await settle("answer");
  const error = find((element) => element.getAttribute("class") === "roadmap-selector-error");
  assert.equal(error?.textContent, `Still unable to load programs for Northeastern: The program list (programs.json) is missing. ${LATER} Retry loading programs`);
  // The error is not a focus target: a span with tabindex is a generic with a name, and the live region already reads it (#220).
  assert.equal(error?.getAttribute("tabindex"), null, "the error text takes no focus");
  assert.ok(document.activeElement === region, `focus stays on the status line, not on ${focused()}`);

  await writeFile(programsFile, programs);
  await press("Retry loading programs");
  await settle("answer");
  assert.equal(status.textContent, "Select a university to browse its ready programs.");
  assert.ok(document.activeElement === document.getElementById("roadmap-university"), `focus moves to the University select, not to ${focused()}`);
  // Each load of the lost list logs the file (#151).
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), Array(2).fill(`Roadmap read failed: Program list is missing: ${PROGRAMS}`));
  await act(async () => root.unmount());
});

test("after Retry loading programs, focus moves to the status line while the programs load, stays there when the retry fails, and moves to the Program select when they land (#156, #220, #236)", async (t) => {
  const { document, root, logged, find, settle, press, choose, focused } = await selectorPage(t);
  await settle("answer");
  await choose("roadmap-university", "northeastern");
  await settle("fail");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  // A retry moves focus to the status region of the line: focus is on the live region itself, a status node (#220).
  const region = find((element) => element.getAttribute("role") === "status");
  assert.ok(region && status.contains(region), "the status line has a status region");
  assert.equal(status.textContent, "Unable to load programs: Could not reach the server. Check your connection and retry. Retry loading programs");
  // A failed load alone does not move focus. The person keeps it on the University select.
  assert.ok(document.activeElement === document.getElementById("roadmap-university"), `focus stays on the University select, not on ${focused()}`);

  await press("Retry loading programs");
  assert.equal(status.textContent, "Loading programs…");
  assert.ok(document.activeElement === region, `focus moves to the status line, not to ${focused()}`);

  await settle("fail");
  const error = find((element) => element.getAttribute("class") === "roadmap-selector-error");
  assert.equal(error?.textContent, `Still unable to load programs: ${UNREACHABLE} ${LATER} Retry loading programs`);
  // The error is not a focus target: a span with tabindex is a generic with a name, and the live region already reads it (#220).
  assert.equal(error?.getAttribute("tabindex"), null, "the error text takes no focus");
  assert.ok(document.activeElement === region, `focus stays on the status line, not on ${focused()}`);

  await press("Retry loading programs");
  await settle("answer");
  assert.equal(status.textContent, "5 ready programs. Other programs are still being crawled.");
  assert.ok(document.activeElement === document.getElementById("roadmap-program"), `focus moves to the Program select, not to ${focused()}`);
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), [], "nothing is logged as an error");
  await act(async () => root.unmount());
});

test("after Retry loading roadmap, focus moves to the status line while the roadmap loads, stays there when the retry fails, and moves to the Program select when it lands (#156, #220, #236)", async (t) => {
  const { document, root, logged, find, settle, press, choose, focused } = await selectorPage(t);
  await settle("answer");
  await choose("roadmap-university", "northeastern");
  await settle("answer");
  await choose("roadmap-program", "computer-science-mscs-sea-8b0d00dbda");
  await settle("fail");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  // A retry moves focus to the status region of the line: focus is on the live region itself, a status node (#220).
  const region = find((element) => element.getAttribute("role") === "status");
  assert.ok(region && status.contains(region), "the status line has a status region");
  assert.equal(status.textContent, "Unable to load roadmap: Could not reach the server. Check your connection and retry. Retry loading roadmap");
  assert.ok(document.activeElement === document.getElementById("roadmap-program"), `focus stays on the Program select, not on ${focused()}`);

  await press("Retry loading roadmap");
  assert.equal(status.textContent, "Loading roadmap…");
  assert.ok(document.activeElement === region, `focus moves to the status line, not to ${focused()}`);

  await settle("fail");
  const error = find((element) => element.getAttribute("class") === "roadmap-selector-error");
  // "Loading roadmap…" can show too briefly to see, so a failed retry changes the text: the press shows (#236 U1).
  assert.equal(error?.textContent, `Still unable to load roadmap: ${UNREACHABLE} ${LATER} Retry loading roadmap`);
  // The error is not a focus target: a span with tabindex is a generic with a name, and the live region already reads it (#220).
  assert.equal(error?.getAttribute("tabindex"), null, "the error text takes no focus");
  assert.ok(document.activeElement === region, `focus stays on the status line, not on ${focused()}`);

  await press("Retry loading roadmap");
  await settle("answer");
  assert.equal(status.textContent, "Showing the selected roadmap.");
  assert.ok(document.activeElement === document.getElementById("roadmap-program"), `focus moves to the Program select, not to ${focused()}`);
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), [], "nothing is logged as an error");
  await act(async () => root.unmount());
});

test("only a retry that fails again says \"Still unable\": a new choice is a new request, so its first failure says \"Unable\" (#236)", async (t) => {
  const { root, find, settle, press, choose } = await selectorPage(t);
  await settle("answer");
  await choose("roadmap-university", "northeastern");
  await settle("answer");
  await choose("roadmap-program", "computer-science-mscs-sea-8b0d00dbda");
  await settle("fail");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  await press("Retry loading roadmap");
  await settle("fail");
  assert.equal(status.textContent, `Still unable to load roadmap: ${UNREACHABLE} ${LATER} Retry loading roadmap`);

  // The person chooses another program instead of a retry.
  await choose("roadmap-program", "computer-science-mscs-976b977119");
  await settle("fail");
  assert.equal(status.textContent, `Unable to load roadmap: ${UNREACHABLE} Retry loading roadmap`);

  await press("Retry loading roadmap");
  await settle("fail");
  assert.equal(status.textContent, `Still unable to load roadmap: ${UNREACHABLE} ${LATER} Retry loading roadmap`);
  // The person goes back and chooses the university again instead of a retry.
  await press("Back to the current program");
  await choose("roadmap-university", "northeastern");
  await settle("fail");
  assert.equal(status.textContent, `Unable to load programs: ${UNREACHABLE} Retry loading programs`);
  await act(async () => root.unmount());
});

test("a network failure gives a plain message, not the browser text, and a server answer keeps its reason (#220)", async (t) => {
  const { rootDir, root, logged, find, settle, press, choose } = await selectorPage(t);
  // fetch rejects with a TypeError ("Failed to fetch") when the request does not reach the server.
  await settle("fail");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  assert.equal(status.textContent, "Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities");

  await press("Retry loading universities");
  await settle("answer");
  // The program list goes missing after the university list lands, so the server answers the program request with its reason.
  await rm(path.join(rootDir, PROGRAMS));
  await choose("roadmap-university", "northeastern");
  await settle("answer");
  assert.equal(status.textContent, "Unable to load programs: The program list (programs.json) is missing. Retry loading programs");
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), [`Roadmap read failed: Program list is missing: ${PROGRAMS}`]);
  await act(async () => root.unmount());
});

test("an answer that is not JSON, such as an HTML error page, gives a plain message, not the parser text, that agrees with its Retry button (#220, #224)", async (t) => {
  const { root, find, settle, press } = await selectorPage(t);
  // response.json() throws a SyntaxError with parser text, such as `Unexpected token '<', "<!DOCTYPE "... is not valid JSON`.
  await settle("error page");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  // A Retry button is next to the text, so the text does not say "Retry later" (#224 U1).
  assert.equal(status.textContent, "Unable to load universities: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading universities");
  await press("Retry loading universities");
  await settle("answer");
  assert.equal(status.textContent, "Select a university to browse its ready programs.");
  await act(async () => root.unmount());
});

test("a 200 answer with body null gives the unreadable-answer text, not the network text: the server was reached (#224 U2)", async (t) => {
  const { root, logged, find, settle, press, choose } = await selectorPage(t);
  // The code reads a field of the answer, so a null answer throws a TypeError. fetch itself did not fail.
  await settle("null");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  assert.equal(status.textContent, `Unable to load universities: ${UNREADABLE} Retry loading universities`);

  await press("Retry loading universities");
  await settle("answer");
  await choose("roadmap-university", "northeastern");
  await settle("null");
  assert.equal(status.textContent, `Unable to load programs: ${UNREADABLE} Retry loading programs`);
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), [], "nothing is logged as an error");
  await act(async () => root.unmount());
});

test("a retry that gets a 200 answer with body null again says \"Still unable\" and gives the next step (#236 U2, review 2026-12-16 2152 L3)", async (t) => {
  const { root, find, settle, press } = await selectorPage(t);
  await settle("null");
  await press("Retry loading universities");
  await settle("null");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.equal(status?.textContent, `Still unable to load universities: ${UNREADABLE} ${LATER} Retry loading universities`);
  await act(async () => root.unmount());
});

test("a retry of the university list that lands with a lost program list says \"Unable\": the cause is new (review 2026-12-16 2152, L1)", async (t) => {
  const { rootDir, root, find, settle, press } = await selectorPage(t);
  await settle("fail");
  await rm(path.join(rootDir, PROGRAMS));
  await press("Retry loading universities");
  await settle("answer");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.equal(status?.textContent, "Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading programs");
  await act(async () => root.unmount());
});

test("after Retry loading programs, only a university that failed before the retry says \"Still unable\": a first failure says \"Unable\" (#258)", async (t) => {
  const { rootDir, root, find, settle, press } = await selectorPage(t);
  await rm(path.join(rootDir, PROGRAMS));
  await settle("answer");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  assert.equal(status.textContent, `Unable ${lost("Northeastern")} Retry loading programs`);

  // Georgia Tech loses its program list after the first load, so its first failure comes with the retry.
  await loseGeorgiaTechList(rootDir);
  await press("Retry loading programs");
  await settle("answer");
  assert.equal(status.textContent, `Unable ${lost("Georgia Tech")} Still unable ${lost("Northeastern")} ${LATER} Retry loading programs`);

  // Both universities failed before this retry, so both fail again.
  await press("Retry loading programs");
  await settle("answer");
  assert.equal(status.textContent, `Still unable ${lost("Georgia Tech")} Still unable ${lost("Northeastern")} ${LATER} Retry loading programs`);
  await act(async () => root.unmount());
});

test("after Retry loading programs, a list with only new failures says \"Unable\" with no next step, also after a retry that did not reach the server (#258)", async (t) => {
  const { rootDir, root, find, settle, press } = await selectorPage(t);
  const programsFile = path.join(rootDir, PROGRAMS);
  const programs = await readFile(programsFile, "utf8");
  await rm(programsFile);
  await settle("answer");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  await press("Retry loading programs");
  await settle("fail");
  assert.equal(status.textContent, `Still unable to load programs: ${UNREACHABLE} ${LATER} Retry loading programs`);

  // Northeastern has its program list back, and Georgia Tech loses its list. So each failure after this retry is new.
  await writeFile(programsFile, programs);
  await loseGeorgiaTechList(rootDir);
  await press("Retry loading programs");
  await settle("answer");
  assert.equal(status.textContent, `Unable ${lost("Georgia Tech")} Retry loading programs`);

  // Northeastern loses its list again. It loaded before this retry, so its failure is new. Georgia Tech fails again.
  await rm(programsFile);
  await press("Retry loading programs");
  await settle("answer");
  assert.equal(status.textContent, `Still unable ${lost("Georgia Tech")} Unable ${lost("Northeastern")} ${LATER} Retry loading programs`);
  await act(async () => root.unmount());
});

test("the answer of an old roadmap request does not reach the map: only the last choice does (review 2026-12-16 2152, L5)", async (t) => {
  const { rootDir, root, settle, choose, roadmaps, requests } = await selectorPage(t);
  await settle("answer");
  await choose("roadmap-university", "northeastern");
  await settle("answer");
  await choose("roadmap-program", "computer-science-mscs-sea-8b0d00dbda");
  await choose("roadmap-program", "computer-science-mscs-976b977119");
  // Answer the old request first. The selector is still busy with the new one, so answer it outside settle.
  const old = requests.shift();
  assert.ok(old, "the old request is open");
  const answer = await handleRoadmapsRequest(new NextRequest(new URL(old.url, "http://localhost")), rootDir);
  await act(async () => old.resolve(answer));
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  // A new choice first clears the map with null. Count the roadmaps only.
  const loaded = () => roadmaps.filter(Boolean);
  assert.equal(loaded().length, 0, "the old answer does not reach the map");
  await settle("answer");
  assert.equal(loaded().length, 1, "the new answer reaches the map");
  assert.match(JSON.stringify(loaded()[0]).slice(0, 2000), /976b977119/);
  await act(async () => root.unmount());
});

test("a 200 roadmap answer with body null gives the unreadable-answer text, not \"Showing the selected roadmap.\" (#224 U2)", async (t) => {
  const { root, logged, find, settle, choose } = await selectorPage(t);
  await settle("answer");
  await choose("roadmap-university", "northeastern");
  await settle("answer");
  await choose("roadmap-program", "computer-science-mscs-sea-8b0d00dbda");
  // The selector gives the whole answer to the map, so a null answer throws nothing by itself.
  await settle("null");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  assert.equal(status.textContent, `Unable to load roadmap: ${UNREADABLE} Retry loading roadmap`);
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), [], "nothing is logged as an error");
  await act(async () => root.unmount());
});

test("a connection that drops while the answer downloads gives the network text, not the unreadable-answer text (review 2026-12-16 0131, F1)", async (t) => {
  const { root, logged, find, settle, press, choose } = await selectorPage(t);
  await settle("dropped body");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  assert.equal(status.textContent, `Unable to load universities: ${UNREACHABLE} Retry loading universities`);

  await press("Retry loading universities");
  await settle("answer");
  await choose("roadmap-university", "northeastern");
  await settle("dropped body");
  assert.equal(status.textContent, `Unable to load programs: ${UNREACHABLE} Retry loading programs`);

  await press("Retry loading programs");
  await settle("answer");
  await choose("roadmap-program", "computer-science-mscs-sea-8b0d00dbda");
  await settle("dropped body");
  assert.equal(status.textContent, `Unable to load roadmap: ${UNREACHABLE} Retry loading roadmap`);
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), [], "nothing is logged as an error");
  await act(async () => root.unmount());
});

test("a 200 answer {} gives the unreadable-answer text, and the map does not get it (review 2026-12-16 0131, F2)", async (t) => {
  const { root, logged, find, settle, press, choose, roadmaps } = await selectorPage(t);
  await settle("empty object");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  assert.equal(status.textContent, `Unable to load universities: ${UNREADABLE} Retry loading universities`);

  await press("Retry loading universities");
  await settle("answer");
  await choose("roadmap-university", "northeastern");
  await settle("empty object");
  assert.equal(status.textContent, `Unable to load programs: ${UNREADABLE} Retry loading programs`);

  await press("Retry loading programs");
  await settle("answer");
  await choose("roadmap-program", "computer-science-mscs-sea-8b0d00dbda");
  await settle("empty object");
  assert.equal(status.textContent, `Unable to load roadmap: ${UNREADABLE} Retry loading roadmap`);
  assert.deepEqual(roadmaps.filter(Boolean), [], "the map gets no roadmap");
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), [], "nothing is logged as an error");
  await act(async () => root.unmount());
});

test("an error of the map is not a load error: it does not get the unreadable-answer text, and it stays uncaught for the browser to report (#236 F1)", async (t) => {
  const uncaught = unhandledRejections(t);
  const mapError = new TypeError("Cannot read properties of undefined (reading 'courses')");
  const { root, logged, find, settle, choose } = await selectorPage(t, (roadmap) => { if (roadmap) throw mapError; });
  await settle("answer");
  await choose("roadmap-university", "northeastern");
  await settle("answer");
  await choose("roadmap-program", "computer-science-mscs-sea-8b0d00dbda");
  await settle("answer");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  // The answer of the server was good, so the status line does not blame it.
  assert.equal(status.textContent, "Showing the selected roadmap.");
  assert.deepEqual(uncaught, [mapError], "the error of the map stays uncaught");
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), [], "nothing is logged as an error");
  await act(async () => root.unmount());
});

test("after Retry loading programs for a lost program list, the status says programs, also when the retry does not reach the server (#220, #236)", async (t) => {
  const { rootDir, root, logged, find, settle, press } = await selectorPage(t);
  const programsFile = path.join(rootDir, PROGRAMS);
  const programs = await readFile(programsFile, "utf8");
  await rm(programsFile);
  await settle("answer");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");

  await press("Retry loading programs");
  assert.equal(status.textContent, "Loading programs…");
  // The list request fails before the server. The person asked for the programs, so the error and its button keep that noun.
  // The programs failed before the retry too, so the text says "Still unable" (#236).
  await settle("fail");
  assert.equal(status.textContent, `Still unable to load programs: ${UNREACHABLE} ${LATER} Retry loading programs`);
  await press("Retry loading programs");
  assert.equal(status.textContent, "Loading programs…");

  await writeFile(programsFile, programs);
  await settle("answer");
  assert.equal(status.textContent, "Select a university to browse its ready programs.");
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), [`Roadmap read failed: Program list is missing: ${PROGRAMS}`]);
  await act(async () => root.unmount());
});

test("after Back to the current program, focus moves to the University select, also when Back cancels a load (#156)", async (t) => {
  const { document, root, logged, find, settle, press, choose, focused } = await selectorPage(t);
  await settle("answer");
  await choose("roadmap-university", "northeastern");
  await settle("answer");
  await choose("roadmap-program", "computer-science-mscs-sea-8b0d00dbda");
  await settle("answer");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  assert.equal(status.textContent, "Showing the selected roadmap.");
  const university = document.getElementById("roadmap-university");

  // The button goes away when it resets the selector. The University select is the next control for a new choice.
  await press("Back to the current program");
  assert.equal(status.textContent, "Select a university to browse its ready programs.");
  assert.ok(!find((element) => element.nodeName === "BUTTON"), "the Back button goes away");
  assert.ok(document.activeElement === university, `focus moves to the University select, not to ${focused()}`);

  // Back while the programs load: the reset cancels the load, so the load end must not move focus.
  await choose("roadmap-university", "northeastern");
  assert.equal(status.textContent, "Loading programs…");
  await press("Back to the current program");
  assert.equal(status.textContent, "Select a university to browse its ready programs.");
  assert.ok(document.activeElement === university, `focus moves to the University select, not to ${focused()}`);
  assert.deepEqual(logged.map((args) => args.map(String).join(" ")), [], "nothing is logged as an error");
  await act(async () => root.unmount());
});

test("a click on the status line text during a load does not move focus when the load ends: only a retry does (review 2026-12-14 0131, N2)", async (t) => {
  const { document, root, find, settle, choose, focused } = await selectorPage(t);
  await settle("answer");
  // The choice of the person moves the text into the status region, so a click on the text can focus the region.
  await choose("roadmap-university", "northeastern");
  const status = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(status, "the selector has a status line");
  assert.equal(status.textContent, "Loading programs…");
  const region = find((element) => element.getAttribute("role") === "status");
  assert.ok(region && status.contains(region), "the status line has a status region");
  // tabindex -1 lets a mouse click focus the status region. No retry ran, so the person keeps focus there.
  region.focus();
  await settle("answer");
  assert.ok(document.activeElement === region, `focus stays on the status line, not on ${focused()}`);
  await act(async () => root.unmount());
});

test("the status line has a status region that is empty at mount, so the load does not speak, and the region speaks a change that the person causes (#255)", async (t) => {
  const { document, root, find, settle, choose } = await selectorPage(t);
  const line = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  assert.ok(line, "the selector has a status line");
  assert.equal(line.textContent, "Loading universities…", "the status line shows the load");
  // A live region has the status role or an aria-live value. Some screen readers read a region that mounts with text (#233).
  const live = () => [...document.elements()].filter((element) => line.contains(element) && (element.getAttribute("role") === "status" || (element.getAttribute("aria-live") ?? "off") !== "off"));
  const [region, ...more] = live();
  assert.ok(region && more.length === 0, "the status line has one live region");
  assert.equal(region.textContent, "", "the region is in the page, empty: the load at mount does not speak");

  await settle("answer");
  assert.equal(line.textContent, "Select a university to browse its ready programs.", "the list lands");
  assert.equal(region.textContent, "", "the region stays silent: the person did not cause the change");

  await choose("roadmap-university", "northeastern");
  assert.ok(live()[0] === region && live().length === 1, "the region stays in the page");
  assert.equal(region.textContent, "Loading programs…", "the region says the change that the person caused, so a screen reader hears it");
  assert.equal(line.textContent, "Loading programs…", "the status line shows the text once");
  await settle("answer");
  assert.equal(region.textContent, "5 ready programs. Other programs are still being crawled.", "the region says the result of the load");
  await act(async () => root.unmount());
});

test("a load error at page load speaks with no user event: an error is news, not a quiet status (#255, user advocate review M1)", async (t) => {
  const { root, find, settle } = await selectorPage(t);
  const line = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  const region = find((element) => element.getAttribute("role") === "status");
  assert.ok(line && region && line.contains(region), "the status line has a status region");
  assert.equal(line.textContent, "Loading universities…", "the status line shows the load");
  assert.equal(region.textContent, "", "the load at mount does not speak");

  // On base, the error was a change in the region, so a screen reader heard it. The person did nothing, but must know that the load failed.
  await settle("fail");
  assert.equal(region.textContent, `Unable to load universities: ${UNREACHABLE} Retry loading universities`, "the region says the error");
  assert.equal(line.textContent, region.textContent, "the status line shows the text once");
  await act(async () => root.unmount());
});

test("a list that lands at page load with a lost program list speaks the error with no user event too (#186, #255, user advocate review M1)", async (t) => {
  const { rootDir, root, find, settle } = await selectorPage(t);
  await rm(path.join(rootDir, PROGRAMS));
  await settle("answer");
  const line = find((element) => element.getAttribute("class") === "roadmap-selector-status");
  const region = find((element) => element.getAttribute("role") === "status");
  assert.ok(line && region && line.contains(region), "the status line has a status region");
  assert.equal(region.textContent, "Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading programs", "the region says the error");
  assert.equal(line.textContent, region.textContent, "the status line shows the text once");
  await act(async () => root.unmount());
});
