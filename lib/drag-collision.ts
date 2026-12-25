import { closestCenter, pointerWithin, type CollisionDetection } from "@dnd-kit/core";

/**
 * The term under the pointer (#359). The centre of the dragged card is far to the right of the pointer,
 * because the drag handle is at the left edge of the card.
 * closestCenter is the fallback: a keyboard drag has no pointer, and the pointer can be outside every term.
 */
export const termCollision: CollisionDetection = (args) => {
  const underPointer = pointerWithin(args);
  return underPointer.length ? underPointer : closestCenter(args);
};
