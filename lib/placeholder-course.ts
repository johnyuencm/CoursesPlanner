import type { Course } from "./types";

// The scraper writes this text and the check below reads it: one constant, so a text change cannot break the check (#330).
const PLACEHOLDER_MARK = "are unavailable in the cached department sources.";

/** The text of the scraper's placeholder for `code`: its description and its unverified rules. */
export function placeholderText(code: string): string {
  return `Course details for ${code} ${PLACEHOLDER_MARK}`;
}

/** True for the scraper's placeholder of a course that the cached sources lack. It has no text, credits or rule (#166). */
export function isPlaceholderCourse(course: Pick<Course, "description">): boolean {
  return course.description.includes(PLACEHOLDER_MARK);
}
