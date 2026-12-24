import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import pathwayConfig from "@/config/pathways.json";
import { PageHeading } from "@/components/ui";
import {
  courseBySlug,
  courseSlug,
  creditsLabel,
  needsReview,
  shortestPrerequisiteChain,
  pathwaysFor,
  publicCourses,
  requirementLabel,
  requirementText,
  transitiveUnlocks,
} from "@/lib/course-pages";
import { catalogWords } from "@/lib/catalog-words";
import { simplifyRequirement } from "@/lib/requirement-logic";
import { DESCRIPTION_MAX, clip, pageTitle, readProgram, type ProgramParams } from "@/lib/program-page";
import type { Catalog, Pathway, RequirementExpression } from "@/lib/types";

const pathways = pathwayConfig as Pathway[];

type Props = { params: Promise<ProgramParams & { code: string }> };

export const dynamicParams = false; // only the prerendered course pages exist; anything else is a 404

export async function generateStaticParams({ params }: { params: ProgramParams }) {
  const { catalog } = await readProgram(Promise.resolve(params));
  return publicCourses(catalog).map((course) => ({ code: courseSlug(course.code, catalog) }));
}

function unlockSummary(code: string, catalog: Catalog) {
  const course = catalog.courses.find((item) => item.code === code)!;
  const all = transitiveUnlocks(code, catalog.courses);
  if (!course.unlocks.length) return "It is not a prerequisite for any other course in this catalog.";
  return `It is a direct prerequisite for ${course.unlocks.length} course${course.unlocks.length > 1 ? "s" : ""}` +
    (all.length > course.unlocks.length ? `, and ${all.length - course.unlocks.length} more depend on it through a chain.` : ".");
}

/** `unlockSummary` in fewer words, for the meta description: "It unlocks 3 courses directly and 8 in all." */
function unlockCount(code: string, catalog: Catalog) {
  const direct = catalog.courses.find((item) => item.code === code)!.unlocks.length;
  const all = transitiveUnlocks(code, catalog.courses).length;
  if (!direct) return "It unlocks no other course in this catalog.";
  return `It unlocks ${direct} course${direct > 1 ? "s" : ""}${all > direct ? ` directly and ${all} in all` : ""}.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const { catalog, shortName, routes } = await readProgram(params);
  const course = courseBySlug(catalog, code);
  if (!course) return {};
  return {
    title: pageTitle(`${course.code} ${course.title}`, shortName),
    description: clip(`${course.code} ${course.title} (${creditsLabel(course, catalog)}) in ${shortName}: ${requirementLabel(course, catalog).toLowerCase()}. ${unlockCount(course.code, catalog)}`, DESCRIPTION_MAX),
    alternates: { canonical: routes.course(code) },
  };
}

export default async function CoursePage({ params }: Props) {
  const { code } = await params;
  const { catalog, routes } = await readProgram(params);
  const course = courseBySlug(catalog, code);
  if (!course) notFound();
  const byCode = new Map(catalog.courses.map((item) => [item.code, item]));
  const pageCodes = new Set(publicCourses(catalog).map((item) => item.code));
  const ref = (target: string) => {
    const title = byCode.get(target)?.title;
    const label = <><strong>{target}</strong>{title && !title.startsWith("External course") ? ` ${title}` : ""}</>;
    return pageCodes.has(target) ? <Link href={routes.course(courseSlug(target, catalog))}>{label}</Link> : label;
  };
  // Prerequisite rule with its and/or structure: one row per "and" item; an "or" row reads "One of: ...".
  const rule = (expr: RequirementExpression): ReactNode => {
    if (expr.type === "none") return null;
    if (expr.type === "course") return ref(expr.code);
    if (expr.type === "unknown") return needsReview(expr.text); // never shown as met
    return <>({join(expr, expr.type === "all" ? " and " : " or ")})</>;
  };
  const join = (expr: RequirementExpression & { items: RequirementExpression[] }, separator: string) => {
    // Same code with two grade floors reads as one option (CS 5500: "CS 5010 (D) or CS 5004 or CS 5010 (C)").
    const items = [...new Map(expr.items.map((item) => [requirementText(item), item])).values()];
    return items.map((item, index) => <Fragment key={index}>{index ? separator : ""}{rule(item)}</Fragment>);
  };
  const prerequisites = simplifyRequirement(course.prerequisites);
  const rows = prerequisites.type === "all" ? prerequisites.items : [prerequisites];
  const chain = shortestPrerequisiteChain(course.code, catalog.courses);
  const downstream = transitiveUnlocks(course.code, catalog.courses).filter((item) => !course.unlocks.includes(item));
  const usedBy = pathwaysFor(course.code, pathways);
  const hasCoreq = course.corequisites.type !== "none" && course.corequisiteText.trim();
  // A course that another course names as a corequisite goes in the same term, so it is not free to take late.
  const pairedWith = catalog.courses.filter((item) => item.corequisiteCodes.includes(course.code)).map((item) => item.code);

  return <article className="static-page course-page">
    <PageHeading
      eyebrow={requirementLabel(course, catalog)}
      title={`${course.code} · ${course.title}`}
      description={`${creditsLabel(course, catalog)}. ${unlockSummary(course.code, catalog)}`}
      actions={<Link className="text-link" href={routes.exploreFocus(course.code)}>See it on the course map</Link>}
    />

    <section>
      <h2>What it unlocks</h2>
      {course.unlocks.length ? <ul className="static-list">{course.unlocks.map((item) => <li key={item}>{ref(item)}</li>)}</ul>
        : <p>No course in this catalog lists {course.code} as a prerequisite.{pairedWith.length
          ? ` It is a corequisite of ${pairedWith.join(", ")}, so plan them in the same term.`
          : " You can take it late in the program without blocking anything."}</p>}
      {downstream.length > 0 && <p className="muted">Further down the chain: {downstream.map((item, index) => <span key={item}>{index ? ", " : ""}{ref(item)}</span>)}.</p>}
    </section>

    <section>
      <h2>Before you take it</h2>
      <p>{course.prerequisites.type === "none" ? "No prerequisites." : course.prerequisiteText}</p>
      {course.prerequisiteCodes.length > 0 && <>
        {rows.length > 1 && <p>Take all of these:</p>}
        <ul className="static-list">{rows.map((row, index) => <li key={index}>
          {row.type === "any" ? <>One of: {join(row, ", ")}</> : rule(row)}
        </li>)}</ul>
      </>}
      {chain.length > 2 && <p className="muted">Fewest courses in a row to reach it: {chain.map((item, index) => <span key={item}>{index ? " → " : ""}{ref(item)}</span>)} ({chain.length} courses, counting this one).</p>}
      {hasCoreq && <p><strong>Corequisite:</strong> {course.corequisiteText}</p>}
    </section>

    {usedBy.length > 0 && <section>
      <h2>Paths that use it</h2>
      <ul className="static-list">{usedBy.map(({ pathway, group }) => <li key={`${pathway.id}-${group}`}>
        <Link href={routes.pathway(pathway.id)}>{pathway.name}</Link> <small>{group}</small>
      </li>)}</ul>
    </section>}

    <section>
      <h2>Catalog description</h2>
      <p>{course.description}</p>
      <p className="muted">From the {catalog.requirements.catalogYear} {catalog.university ?? "official"} catalog. <a href={course.officialUrl} rel="noopener">Official course page</a>.
        {catalogWords(catalog).Term} offerings are not in the catalog, so check section times with the university.</p>
    </section>

    <p className="muted">This planner is an advising aid, not an official degree audit. <Link href={routes.courses}>See all courses</Link> or <Link href={routes.plan}>plan your {catalogWords(catalog).terms}</Link>.</p>
  </article>;
}
