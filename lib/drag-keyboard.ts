import type { Active, Announcements, ClientRect, KeyboardCoordinateGetter, Over, ScreenReaderInstructions } from "@dnd-kit/core";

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

// The planner board puts the course code and the term name in the drag data, because the ids are internal (#360).
const code = ({ data }: Active) => data.current?.code;
const term = ({ data }: Active | Over) => data.current?.semesterName;
const stays = (active: Active) => `${code(active)} stays in ${term(active)}.`;

/** The live region messages of a drag, in plain words (#360). The defaults name the internal ids. */
export const dragAnnouncements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${code(active)} in ${term(active)}.`,
  onDragOver: ({ active, over }) => over ? `${code(active)} is over ${term(over)}.` : `${code(active)} is not over a term.`,
  onDragEnd: ({ active, over }) => {
    if (!over) return `Dropped outside the terms. ${stays(active)}`;
    return over.data.current?.semesterId === active.data.current?.semesterId ? `Dropped. ${stays(active)}` : `Dropped ${code(active)} in ${term(over)}.`;
  },
  onDragCancel: ({ active }) => `Cancelled. ${stays(active)}`,
};

/** The hidden help text of each drag handle. It names the keys that termKeyboardCoordinates reads. */
export const dragInstructions: ScreenReaderInstructions = {
  draggable: "To pick up a course, press Space. Press the Left or Right arrow key to move it to the previous or next term. Press Space again to drop it, or press Escape to cancel.",
};
