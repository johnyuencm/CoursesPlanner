import type { Catalog } from "./types";

/** The words for the term calendar and credit unit of a snapshot (#76). Absent fields keep the MSCS words. */
export function catalogWords(catalog?: Pick<Catalog, "creditUnit" | "termCalendar"> | null) {
  const quarter = catalog?.termCalendar === "quarter";
  const units = catalog?.creditUnit === "quarter-units" || catalog?.creditUnit === "mit-units";
  return {
    term: quarter ? "quarter" : "semester",
    Term: quarter ? "Quarter" : "Semester",
    terms: quarter ? "quarters" : "semesters",
    credit: units ? "unit" : "credit",
    credits: units ? "units" : "credits",
    Credits: units ? "Units" : "Credits",
    /** The short word after a course's credit number. */
    cr: units ? "units" : "cr",
  };
}

export type CatalogWords = ReturnType<typeof catalogWords>;
