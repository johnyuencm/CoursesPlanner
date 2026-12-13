import type { Metadata } from "next";
import PlannerBoard from "@/components/planner-board";
import { DegreeRules } from "@/components/program-summary";
import { readProgram, type ProgramParams } from "@/lib/program-page";
import { requirementTier } from "@/lib/requirements-v2";
import { PLAN_CHECK_LIST } from "@/lib/validation";

type Props = { params: Promise<ProgramParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name, catalog, routes } = await readProgram(params);
  const checks = requirementTier(catalog.requirements, catalog.courses) === "audit" ? "prerequisites and degree rules" : PLAN_CHECK_LIST;
  return {
    title: "Build my plan",
    // The browser-only fact comes first: search results and link previews cut at about 160 characters.
    description: `Plan your ${name} terms. The planner saves the plan only in your browser. The planner checks ${checks}.`,
    alternates: { canonical: routes.plan },
  };
}

export default async function PlannerPage({ params }: Props) {
  const { catalog, routes } = await readProgram(params);
  return <>
    <PlannerBoard />
    <div className="static-page course-index">
      <section aria-labelledby="planner-about-title">
        <h2 id="planner-about-title">How the planner works</h2>
        <p>Add courses to semesters. The planner checks each course against its prerequisites and corequisites in the catalog.
          {requirementTier(catalog.requirements, catalog.courses) === "audit" && " It also counts your credits against the degree rules below."} Your plan stays in this browser. Nothing goes to a server.</p>
      </section>
      <DegreeRules catalog={catalog} routes={routes} />
    </div>
  </>;
}
