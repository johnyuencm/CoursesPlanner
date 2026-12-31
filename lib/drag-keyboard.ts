import type { Active, Announcements, ClientRect, KeyboardCoordinateGetter, KeyboardSensorOptions, Over, ScreenReaderInstructions } from "@dnd-kit/core";

import { moveCourseToSemester } from "./plan";
import type { Semester, StudentPlan } from "./types";

const ARROWS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

/**
 * One Left or Right press moves a keyboard drag to the previous or next term (#360).
 * The default getter moves the card 25 px, so the next term took four presses.
 * The board shows its terms in one row at every width, so Up and Down have no term to go to.
 * The card keeps its place in the term, so closestCenter (termCollision) picks the new term.
 */
const termKeyboardCoordinates: KeyboardCoordinateGetter = (event, { currentCoordinates, context: { over, droppableRects } }) => {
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

/**
 * The options of the keyboard sensor of the planner board (#360).
 * An instant scroll: during a smooth scroll of the board, dnd-kit adds the next arrow press to the scroll position of that moment, so a fast second press was lost.
 */
export const keyboardSensorOptions: KeyboardSensorOptions = { coordinateGetter: termKeyboardCoordinates, scrollBehavior: "instant" };

/** The drag data of a course card and of a term column. The messages read the course code and the term name from it, because the ids are internal (#360). */
export const courseDragData = (semester: Semester, code: string) => ({ kind: "course", semesterId: semester.id, semesterName: semester.name, code });
export const termDropData = (semester: Semester) => ({ kind: "semester", semesterId: semester.id, semesterName: semester.name });

const code = ({ data }: Active) => data.current?.code;
const ownTerm = (active: Active, over: Over) => over.data.current?.semesterId === active.data.current?.semesterId;

/**
 * The live region messages of a drag on this plan, in plain words (#360). The defaults name the internal ids.
 * The drop message asks moveCourseToSemester, as the board does, because the app refuses some drops.
 */
export const dragAnnouncements = (plan: StudentPlan): Announcements => {
  // Two terms can have the same name, and a live region does not say the same text again, so such a term also gets its place.
  const term = ({ data }: Active | Over) => {
    const { semesterId, semesterName: name } = data.current ?? {};
    const shared = plan.semesters.some((other) => other.id !== semesterId && other.name === name);
    return shared ? `${name} (term ${plan.semesters.findIndex(({ id }) => id === semesterId) + 1} of ${plan.semesters.length})` : name;
  };
  const stays = (active: Active) => `${code(active)} stays in ${term(active)}.`;
  return {
    onDragStart: ({ active }) => `Picked up ${code(active)} in ${term(active)}.`,
    // At pickup, dnd-kit writes this message in the same task as the start message, so a user hears only this message.
    onDragOver: ({ active, over }) => {
      if (!over) return `${code(active)} is not over a term.`;
      return ownTerm(active, over) ? `${code(active)} is over ${term(over)}, its current term.` : `${code(active)} is over ${term(over)}.`;
    },
    onDragEnd: ({ active, over }) => {
      if (!over) return `Dropped outside the terms. ${stays(active)}`;
      const result = moveCourseToSemester(plan, code(active), active.data.current?.semesterId, over.data.current?.semesterId);
      if (result.ok) return `Dropped ${code(active)} in ${term(over)}.`;
      if (result.reason === "same-term") return `Dropped. ${stays(active)}`;
      if (result.reason === "duplicate") return `Not moved. ${code(active)} is already in ${term(over)}.`;
      // The app alert gives the reason, for example a full term, so this message does not repeat it.
      return `Not moved. ${stays(active)}`;
    },
    onDragCancel: ({ active }) => `Cancelled. ${stays(active)}`,
  };
};

/** The hidden help text of each drag handle. It names the keys that termKeyboardCoordinates reads. */
export const dragInstructions: ScreenReaderInstructions = {
  draggable: "To pick up a course, press Space. Press the Left or Right arrow key to move it to the previous or next term. Press Space again to drop it, or press Escape to cancel.",
};
