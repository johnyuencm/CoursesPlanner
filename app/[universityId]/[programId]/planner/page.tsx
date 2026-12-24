import type { Metadata } from "next";
import PlannerBoard from "@/components/planner-board";
import { DegreeRules } from "@/components/program-summary";
import { catalogWords } from "@/lib/catalog-words";
import { readProgram, type ProgramParams } from "@/lib/program-page";
import { requirementTier } from "@/lib/requirements-v2";
import { PLAN_CHECK_LIST } from "@/lib/validation";

type Props = { params: Promise<ProgramParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name, catalog, routes } = await readProgram(params);
  // The Audit text names the plan checks as a group, so that the degree audit fits before the cut (#214).
  const checks = requirementTier(catalog.requirements, catalog.courses) === "audit" ? "It runs plan checks and a degree audit." : `The planner checks ${PLAN_CHECK_LIST}.`;
  return {
    title: "Build my plan",
    // The browser-only fact comes first: search results and link previews cut at about 160 characters.
    description: `Plan your ${name} terms. The planner saves the plan only in your browser. ${checks}`,
    alternates: { canonical: routes.plan },
  };
}

export default async function PlannerPage({ params }: Props) {
  const { catalog, routes } = await readProgram(params);
  const words = catalogWords(catalog);
  return <>
    <PlannerBoard />
    <div className="static-page course-index">
      <section aria-labelledby="planner-about-title">
        <h2 id="planner-about-title">How the planner works</h2>
        <p>Add courses to {words.terms}. The planner checks {PLAN_CHECK_LIST}.
          {requirementTier(catalog.requirements, catalog.courses) === "audit" && ` It also counts your ${words.credits} against the degree rules below.`} Your plan stays in this browser. Nothing goes to a server.</p>
      </section>
      <DegreeRules catalog={catalog} routes={routes} />
    </div>
  </>;
}
