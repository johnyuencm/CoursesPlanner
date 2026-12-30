import type { ClientRect, KeyboardCoordinateGetter } from "@dnd-kit/core";

const ARROWS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

/**
 * One Left or Right press moves a keyboard drag to the previous or next term (#360).
 * The default getter moves the card 25 px, so the next term took four presses.
 * The board shows its terms in one row at every width, so Up and Down have no term to go to.
 * The card keeps its place in the term, so closestCenter (termCollision) picks the new term.
 */
export const termKeyboardCoordinates: KeyboardCoordinateGetter = (event, { currentCoordinates, context: { over, droppableRects } }) => {
  if (!ARROWS.includes(event.code)) return undefined;
  // While a course is picked up, an arrow key moves the course, not the page (as in sortableKeyboardCoordinates).
  event.preventDefault();
  const step = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
  const from = over ? droppableRects.get(over.id) : undefined;
  if (!step || !from) return undefined;
  let to: ClientRect | undefined;
  for (const rect of droppableRects.values()) {
    const distance = (rect.left - from.left) * step;
    if (distance > 0 && (!to || distance < (to.left - from.left) * step)) to = rect;
  }
  return to ? { x: currentCoordinates.x + to.left - from.left, y: currentCoordinates.y } : undefined;
};
