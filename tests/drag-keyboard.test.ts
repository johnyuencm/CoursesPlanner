// A keyboard drag on the planner board (#360): one arrow press moves the course one term,
// and the live region names the course and the term in plain words.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import type { Announcements, KeyboardCoordinateGetter } from "@dnd-kit/core";

import { courseDragData, dragAnnouncements, dragInstructions, keyboardSensorOptions, termDropData } from "../lib/drag-keyboard";
import { MAX_COURSES_PER_SEMESTER } from "../lib/plan";
import type { Semester, StudentPlan } from "../lib/types";

type Args = Parameters<KeyboardCoordinateGetter>[1];

const rect = (left: number) => ({ left, width: 248, right: left + 248, top: 100, height: 600, bottom: 700 });
/** Three 248 px terms in one row with a 12 px gap, as the board shows them. */
const terms = { fall: rect(0), spring: rect(260), summer: rect(520) };

/** A key press while the card is over `overId`, through the keyboard sensor options of the planner board. The card starts 9 px inside its term. */
function press(code: string, overId: keyof typeof terms | null, card = { x: 9, y: 140 }, order: (keyof typeof terms)[] = ["fall", "spring", "summer"]) {
  let prevented = false;
  const event = { code, preventDefault: () => { prevented = true; } } as unknown as KeyboardEvent;
  const args = {
    active: "course:fall:CS 5100",
    currentCoordinates: card,
    context: { over: overId === null ? null : { id: overId }, droppableRects: new Map(order.map((id) => [id, terms[id]])) },
  } as unknown as Args;
  return { to: keyboardSensorOptions.coordinateGetter!(event, args), prevented };
}

test("one Right press moves the card into the next term", () => {
  assert.deepEqual(press("ArrowRight", "fall").to, { x: 269, y: 140 });
});

test("one Left press moves the card into the previous term", () => {
  assert.deepEqual(press("ArrowLeft", "spring", { x: 269, y: 140 }).to, { x: 9, y: 140 });
});

test("the next term is the nearest term, not the next one in the map", () => {
  // The map has the terms in mount order. After a term moves earlier, that is not the board order.
  assert.deepEqual(press("ArrowRight", "fall", undefined, ["summer", "fall", "spring"]).to, { x: 269, y: 140 });
});

test("Right in the last term and Left in the first term do not move the card", () => {
  assert.equal(press("ArrowRight", "summer", { x: 529, y: 140 }).to, undefined);
  assert.equal(press("ArrowLeft", "fall").to, undefined);
});

test("Up and Down do not move the card, because the board shows its terms in one row", () => {
  assert.equal(press("ArrowUp", "spring").to, undefined);
  assert.equal(press("ArrowDown", "spring").to, undefined);
});

test("with no term under the card, an arrow does not move the card", () => {
  assert.equal(press("ArrowRight", null).to, undefined);
});

test("an arrow key does not scroll the page while a course is picked up", () => {
  for (const code of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) assert.equal(press(code, "summer").prevented, true, code);
  assert.equal(press("KeyA", "fall").prevented, false);
});

test("the keyboard sensor scrolls the board at once", () => {
  // A smooth scroll of the board took about 300 ms. dnd-kit adds the next step to the scroll position at the key press,
  // so a second press in that time lost the rest of the first scroll, and two fast presses moved the course one term.
  assert.equal(keyboardSensorOptions.scrollBehavior, "instant");
});

/** Two terms of a plan. The drag data of the course card and of the term columns comes from the builders that the planner board uses. */
const fallTerm: Semester = { id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 5100" }] };
const springTerm: Semester = { id: "spring-2027", name: "Spring 2027", type: "academic", courses: [] };
const course = { id: "course:fall-2026:CS 5100", data: { current: courseDragData(fallTerm, "CS 5100") } };
const term = (semester: Semester) => ({ id: `semester:${semester.id}`, data: { current: termDropData(semester) } });
const fall = term(fallTerm);
const spring = term(springTerm);
/** The plan on the board. The drop message reads it, because the app refuses some moves. */
const planWith = (spring: Semester): StudentPlan => ({ version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [fallTerm, spring] });
type Message = "onDragStart" | "onDragOver" | "onDragEnd" | "onDragCancel";
const say = (message: Message, over: ReturnType<typeof term> | null, plan = planWith(springTerm)) =>
  dragAnnouncements(plan)[message]({ active: course, over } as unknown as Parameters<Announcements["onDragOver"]>[0]);

test("the drag messages name the course and the term in plain words", () => {
  assert.equal(say("onDragStart", null), "Picked up CS 5100 in Fall 2026.");
  assert.equal(say("onDragOver", spring), "CS 5100 is over Spring 2027.");
  assert.equal(say("onDragEnd", spring), "Dropped CS 5100 in Spring 2027.");
  assert.equal(say("onDragCancel", spring), "Cancelled. CS 5100 stays in Fall 2026.");
});

test("a drop in the start term or outside every term says that the course stays", () => {
  assert.equal(say("onDragEnd", fall), "Dropped. CS 5100 stays in Fall 2026.");
  assert.equal(say("onDragEnd", null), "Dropped outside the terms. CS 5100 stays in Fall 2026.");
  assert.equal(say("onDragOver", null), "CS 5100 is not over a term.");
});

test("a drop in a term that already has the course says that the course did not move", () => {
  // The app keeps the plan and shows no alert for this drop, so this message is the only answer that a user gets.
  const springWithCourse = { ...springTerm, courses: [{ code: "CS 5100" }] };
  assert.equal(say("onDragEnd", spring, planWith(springWithCourse)), "Not moved. CS 5100 is already in Spring 2027.");
});

test("a drop in a full term says that the course did not move", () => {
  // The app alert gives the reason ("Spring 2027 supports up to 32 planned courses."), so this message does not repeat it.
  const fullSpring = { ...springTerm, courses: Array.from({ length: MAX_COURSES_PER_SEMESTER }, (_, index) => ({ code: `CS ${7000 + index}` })) };
  assert.equal(say("onDragEnd", spring, planWith(fullSpring)), "Not moved. CS 5100 stays in Fall 2026.");
});

test("over its own term, the message says that the term is the current term of the course", () => {
  // At pickup, dnd-kit writes this message in the same task as the start message, so a user hears only this message.
  // It is also the message when the course comes back to its own term.
  assert.equal(say("onDragOver", fall), "CS 5100 is over Fall 2026, its current term.");
});

test("two terms with the same name get their place on the board, so each move changes the message", () => {
  // Each "Add internship / co-op" names the term "Internship / Co-op". A live region does not say the same text again.
  const coop = (id: string): Semester => ({ id, name: "Internship / Co-op", type: "coop", courses: [] });
  const plan: StudentPlan = { ...planWith(springTerm), semesters: [fallTerm, coop("a"), coop("b")] };
  assert.equal(say("onDragOver", term(coop("a")), plan), "CS 5100 is over Internship / Co-op (term 2 of 3).");
  assert.equal(say("onDragOver", term(coop("b")), plan), "CS 5100 is over Internship / Co-op (term 3 of 3).");
  assert.equal(say("onDragEnd", term(coop("b")), plan), "Dropped CS 5100 in Internship / Co-op (term 3 of 3).");
});

test("the screen reader instructions name the keys of a keyboard drag", () => {
  assert.equal(dragInstructions.draggable, "To pick up a course, press Space. Press the Left or Right arrow key to move it to the previous or next term. Press Space again to drop it, or press Escape to cancel.");
});

test("the planner board imports and uses the keyboard sensor options, the drag data builders and the messages", () => {
  // The tests above check what each of these does. The fake DOM of the tests has no layout, so a keyboard drag cannot run here.
  // The live walk runs the drag in Chromium (artifacts/reviews/logs-360/live-walk.cjs).
  const board = readFileSync(path.join(process.cwd(), "components", "planner-board.tsx"), "utf8");
  for (const name of ["keyboardSensorOptions", "courseDragData", "termDropData", "dragAnnouncements", "dragInstructions"]) {
    assert.ok((board.match(new RegExp(`\\b${name}\\b`, "g")) ?? []).length >= 2, `the board imports and uses ${name}`);
  }
});
