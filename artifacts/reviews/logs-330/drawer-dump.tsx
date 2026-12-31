import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { AppContext, useAppContextValue } from "../../../components/app-provider";
import { CourseDetail } from "../../../components/course-dialogs";
import { readProgramCatalog } from "../../../lib/program-catalog";
import { validatePlan } from "../../../lib/requirements-v2";
const KEY = process.argv[3] ?? "northeastern/cybersecurity-ms-429a5fa183";
const code = process.argv[2] ?? "CY 5200";
(async () => {
  const catalog = await readProgramCatalog(KEY);
  const plan = { version: 1 as const, completedCourses: (process.argv[4] ?? "").split(",").filter(Boolean), waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic" as const, courses: [] }] };
  function Drawer() {
    const value = { ...useAppContextValue(KEY), catalog, plan, progress: validatePlan(plan, catalog) };
    return createElement(AppContext.Provider, { value }, createElement(CourseDetail, { code }));
  }
  const html = renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(Drawer)));
  const m = html.match(/<div class="callout (?:callout-warning)?"><svg(?:(?!<div).)*?<\/svg><div><strong>(.*?)<\/strong><p>(.*?)<\/p>/);
  console.log(code, "=>", m ? `${m[1]} | ${m[2]}` : "NO MATCH");
})();
