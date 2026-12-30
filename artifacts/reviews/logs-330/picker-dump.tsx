import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppContext, useAppContextValue } from "../../../components/app-provider";
import { CoursePicker } from "../../../components/course-dialogs";
import { readProgramCatalog } from "../../../lib/program-catalog";
import { validatePlan } from "../../../lib/requirements-v2";
const KEY = "northeastern/cybersecurity-ms-429a5fa183";
const code = process.argv[2] ?? "CY 5200";
(async () => {
  const catalog = await readProgramCatalog(KEY);
  const plan = { version: 1 as const, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic" as const, courses: [] }] };
  function Picker() {
    const value = { ...useAppContextValue(KEY), catalog, plan, progress: validatePlan(plan, catalog), picker: { courseCode: code } };
    return createElement(AppContext.Provider, { value }, createElement(CoursePicker));
  }
  const html = renderToStaticMarkup(createElement(Picker));
  const i = html.indexOf("picker-selection");
  console.log(html.slice(i - 20, i + 1600));
})();
