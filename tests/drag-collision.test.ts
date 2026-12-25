// The term that a dragged course drops into (#359).
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import type { CollisionDetection } from "@dnd-kit/core";

import { termCollision } from "../lib/drag-collision";

type Args = Parameters<CollisionDetection>[0];

const rect = (left: number, width: number) => ({ left, width, right: left + width, top: 0, height: 400, bottom: 400 });
const terms = [{ id: "fall", rect: rect(0, 248) }, { id: "spring", rect: rect(262, 248) }, { id: "summer", rect: rect(524, 248) }];

/** A 230 px card, dragged by the handle at its left edge: the card centre is about 100 px right of the pointer. */
function drag(cardLeft: number, pointerX: number | null): Args {
  return {
    active: { id: "course" },
    collisionRect: rect(cardLeft, 230),
    droppableRects: new Map(terms.map((term) => [term.id, term.rect])),
    droppableContainers: terms.map((term) => ({ id: term.id })),
    pointerCoordinates: pointerX === null ? null : { x: pointerX, y: 100 },
  } as unknown as Args;
}

const first = (args: Args) => termCollision(args)[0]?.id;

test("a mouse drag picks the term under the pointer at 10%, 50% and 90% of its width", () => {
  for (const share of [0.1, 0.5, 0.9]) {
    const x = 262 + 248 * share;
    assert.equal(first(drag(x - 15, x)), "spring", `pointer at ${share * 100}%`);
  }
});

test("a keyboard drag has no pointer, so it picks the term nearest to the card centre", () => {
  assert.equal(first(drag(520, null)), "summer");
});

test("a mouse drag with the pointer outside every term picks the term nearest to the card centre", () => {
  assert.equal(first(drag(245, 255)), "spring");
});

test("the planner board gives termCollision to its DndContext", () => {
  // With no wiring, each test above passed and the board used another choice (PR #363 review).
  const board = readFileSync(path.join(process.cwd(), "components", "planner-board.tsx"), "utf8");
  assert.match(board, /<DndContext [^\n]*collisionDetection=\{termCollision\}/);
});
