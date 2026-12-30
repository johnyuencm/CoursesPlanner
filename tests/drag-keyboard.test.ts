// A keyboard drag on the planner board (#360): one arrow press moves the course one term,
// and the live region names the course and the term in plain words.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import type { Announcements, KeyboardCoordinateGetter } from "@dnd-kit/core";

import { dragAnnouncements, dragInstructions, termKeyboardCoordinates } from "../lib/drag-keyboard";

type Args = Parameters<KeyboardCoordinateGetter>[1];

const rect = (left: number) => ({ left, width: 248, right: left + 248, top: 100, height: 600, bottom: 700 });
/** Three 248 px terms in one row with a 12 px gap, as the board shows them. */
const terms = { fall: rect(0), spring: rect(260), summer: rect(520) };

/** A key press while the card is over `overId`. The card starts 9 px inside its term. */
function press(code: string, overId: keyof typeof terms | null, card = { x: 9, y: 140 }, order: (keyof typeof terms)[] = ["fall", "spring", "summer"]) {
  let prevented = false;
  const event = { code, preventDefault: () => { prevented = true; } } as unknown as KeyboardEvent;
  const args = {
    active: "course:fall:CS 5100",
    currentCoordinates: card,
    context: { over: overId === null ? null : { id: overId }, droppableRects: new Map(order.map((id) => [id, terms[id]])) },
  } as unknown as Args;
  return { to: termKeyboardCoordinates(event, args), prevented };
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

test("the planner board gives termKeyboardCoordinates to its keyboard sensor, with an instant scroll", () => {
  // A smooth scroll of the board took about 300 ms. dnd-kit adds the next step to the scroll position at the key press,
  // so a second press in that time lost the rest of the first scroll, and two fast presses moved the course one term.
  const board = readFileSync(path.join(process.cwd(), "components", "planner-board.tsx"), "utf8");
  assert.match(board, /useSensor\(KeyboardSensor, \{ coordinateGetter: termKeyboardCoordinates, scrollBehavior: "instant" \}\)/);
});

/** The drag data of a course card and of a term column, as the planner board gives them. */
const course = { id: "course:fall-2026:CS 5100", data: { current: { kind: "course", semesterId: "fall-2026", semesterName: "Fall 2026", code: "CS 5100" } } };
const term = (semesterId: string, semesterName: string) => ({ id: `semester:${semesterId}`, data: { current: { kind: "semester", semesterId, semesterName } } });
const fall = term("fall-2026", "Fall 2026");
const spring = term("spring-2027", "Spring 2027");
type Message = "onDragStart" | "onDragOver" | "onDragEnd" | "onDragCancel";
const say = (message: Message, over: ReturnType<typeof term> | null) => dragAnnouncements[message]({ active: course, over } as unknown as Parameters<Announcements["onDragOver"]>[0]);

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

test("over its own term, the message says that the term is the current term of the course", () => {
  // At pickup, dnd-kit writes this message in the same task as the start message, so a user hears only this message.
  // It is also the message when the course comes back to its own term.
  assert.equal(say("onDragOver", fall), "CS 5100 is over Fall 2026, its current term.");
});

test("the screen reader instructions name the keys of a keyboard drag", () => {
  assert.equal(dragInstructions.draggable, "To pick up a course, press Space. Press the Left or Right arrow key to move it to the previous or next term. Press Space again to drop it, or press Escape to cancel.");
});

test("the planner board gives the plain messages to its DndContext and names the term in the drag data", () => {
  const board = readFileSync(path.join(process.cwd(), "components", "planner-board.tsx"), "utf8");
  assert.match(board, /<DndContext [^\n]*accessibility=\{\{ announcements: dragAnnouncements, screenReaderInstructions: dragInstructions \}\}/);
  assert.match(board, /useDraggable\(\{[\s\S]*?data: \{ kind: "course", semesterId: semester\.id, semesterName: semester\.name, code: item\.code \}/);
  assert.match(board, /useDroppable\(\{[\s\S]*?data: \{ kind: "semester", semesterId: semester\.id, semesterName: semester\.name \}/);
});
