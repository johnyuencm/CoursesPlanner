import { strict as assert } from "node:assert";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { PrerequisiteChainView } from "../components/target-path";
import { emptyPlan, previewChainInsert } from "../lib/plan";
import { readProgramCatalog } from "../lib/program-catalog";
import type { Catalog } from "../lib/types";

const seattle = JSON.parse(readFileSync(path.join(process.cwd(), "data", "catalog.json"), "utf8")) as Catalog;

test("blocked-course chain view explains why, remaining chain, earliest term, and add action", () => {
  const preview = previewChainInsert("CS 6510", seattle.courses, emptyPlan(), seattle);
  const markup = renderToStaticMarkup(
    createElement(PrerequisiteChainView, {
      preview,
      kicker: "Blocked",
      onSelectCode: () => {},
      onApply: () => {},
      applyEnabled: true,
    }),
  );
  assert.match(markup, /Why can(?:'|\&apos;|\&\#x27;)t I take this\?/);
  assert.match(markup, /CS 5010/);
  assert.match(markup, /CS 5500/);
  assert.match(markup, /Earliest term for CS 6510/);
  assert.match(markup, /Fall 2027/);
  assert.match(markup, /Add prerequisite chain to plan/);
});

test("chain view surfaces overload warnings before the apply control", () => {
  const loaded = {
    ...emptyPlan(),
    semesters: emptyPlan().semesters.map((semester) =>
      semester.id === "fall-2026"
        ? { ...semester, courses: [{ code: "CS 5800", credits: 4 }, { code: "CS 6140", credits: 4 }] }
        : semester,
    ),
  };
  const preview = previewChainInsert("CS 5500", seattle.courses, loaded, seattle);
  const markup = renderToStaticMarkup(
    createElement(PrerequisiteChainView, {
      preview,
      kicker: "Blocked",
      onSelectCode: () => {},
      onApply: () => {},
      applyEnabled: true,
    }),
  );
  const overloadAt = markup.indexOf("overload");
  const applyAt = markup.indexOf("Add prerequisite chain to plan");
  assert.ok(overloadAt >= 0);
  assert.ok(applyAt > overloadAt);
  assert.match(markup, /typical load is 8/);
});

test("unscheduled chain view shows the conflict and hides apply", () => {
  const withTarget = {
    ...emptyPlan(),
    semesters: emptyPlan().semesters.map((semester) =>
      semester.id === "spring-2027" ? { ...semester, courses: [{ code: "CS 6510", credits: 4 }] } : semester,
    ),
  };
  const preview = previewChainInsert("CS 6510", seattle.courses, withTarget, seattle);
  const markup = renderToStaticMarkup(
    createElement(PrerequisiteChainView, {
      preview,
      kicker: "Blocked",
      onSelectCode: () => {},
      onApply: () => {},
      applyEnabled: true,
    }),
  );
  assert.match(markup, /cannot fit before Spring 2027/);
  assert.doesNotMatch(markup, /Add prerequisite chain to plan/);
});

/** The why list and the warning list of a chain view, as plain text. */
function listTexts(markup: string) {
  const items = (list: string) => [...(markup.match(new RegExp(`<ul class="${list}">(.*?)</ul>`))?.[1] ?? "").matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((item) => item[1]!.replace(/<[^>]+>/g, "").trim());
  return { why: items("why-blocked-reasons"), warnings: items("why-blocked-conflicts warning") };
}

test("the review chain view of CY 5200 gives its long rule one time (#330 UA326-3)", async () => {
  const cyber = await readProgramCatalog("northeastern/cybersecurity-ms-429a5fa183");
  const markup = renderToStaticMarkup(
    createElement(PrerequisiteChainView, {
      preview: previewChainInsert("CY 5200", cyber.courses, emptyPlan(), cyber),
      kicker: "Path to CY 5200",
      onSelectCode: () => {},
      onApply: () => {},
      applyEnabled: true,
    }),
  );
  assert.deepEqual(listTexts(markup), {
    why: ["Prerequisite could not be verified: graduate program admission."],
    warnings: ["Prerequisite could not be verified: (CS 2550 (minimum grade D-) OR CY 2550 (minimum grade D-) OR IA 5010 (minimum grade C-) OR CY 5010 (minimum grade C-) OR unverified requirement: graduate program admission)."],
  });
});

test("chain view of an unverified course asks for review and keeps the add action, the placement and the scheduling error (#173)", () => {
  const view = (plan: ReturnType<typeof emptyPlan>) =>
    renderToStaticMarkup(
      createElement(PrerequisiteChainView, {
        preview: previewChainInsert("CS 5330", seattle.courses, plan, seattle),
        kicker: "Path to CS 5330",
        onSelectCode: () => {},
        onApply: () => {},
        applyEnabled: true,
      }),
    );
  // CS 5330 needs MATH 2331 or graduate program admission. The planner cannot verify admission.
  const markup = view(emptyPlan());
  assert.match(markup, /Why does this need review\?/);
  assert.match(markup, /graduate program admission/);
  assert.match(markup, /Suggested: confirm it with your advisor\./);
  assert.doesNotMatch(markup, /Why can(?:'|&apos;|&#x27;)t I take this\?|prerequisites remaining|Earliest term for/);
  // The student can still add it. The placement and the warning of that add stay.
  assert.match(markup, /Fall 2026/);
  // The path adds only CS 5330, so the button names it, not a chain (#330 UA326-2).
  assert.match(markup, /Add CS 5330 to plan/);
  assert.doesNotMatch(markup, /Add prerequisite chain to plan/);
  // The why line gives the short cause, and only the warning gives the whole rule, so the rule shows one time (#330 UA326-3).
  assert.deepEqual(listTexts(markup), {
    why: ["Prerequisite could not be verified: graduate program admission."],
    warnings: ["Prerequisite could not be verified: (MATH 2331 (minimum grade D-) OR unverified requirement: graduate program admission)."],
  });
  // With no academic term, the scheduling error shows one time, not as a count in the heading and the reasons.
  const noTerm = view({ ...emptyPlan(), semesters: emptyPlan().semesters.filter((semester) => semester.type === "coop") });
  assert.equal(noTerm.split("Add an academic term to estimate an earliest semester.").length - 1, 1);
  assert.doesNotMatch(noTerm, /Add CS 5330 to plan|Add prerequisite chain to plan/);
});
