// A keyboard drag on the planner board (#360): one arrow press moves the course one term.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import type { KeyboardCoordinateGetter } from "@dnd-kit/core";

import { termKeyboardCoordinates } from "../lib/drag-keyboard";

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

test("the planner board gives termKeyboardCoordinates to its keyboard sensor", () => {
  const board = readFileSync(path.join(process.cwd(), "components", "planner-board.tsx"), "utf8");
  assert.match(board, /useSensor\(KeyboardSensor, \{ coordinateGetter: termKeyboardCoordinates \}\)/);
});
