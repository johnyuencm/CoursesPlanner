import type { Metadata } from "next";
import { PathwaysWorkspace } from "@/components/pathways-workspace";
import { PathwayList } from "@/components/program-summary";
import { programPathways } from "@/lib/pathways";
import { readProgram, type ProgramParams } from "@/lib/program-page";

type Props = { params: Promise<ProgramParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key, name, routes } = await readProgram(params);
  // A program with no pathway file shows an empty state (#73): thin content, so `noindex`.
  if (!programPathways(key).length) {
    return { robots: { index: false, follow: true }, title: "Paths", description: `The ${name} program has no suggested course paths yet.`, alternates: { canonical: routes.paths } };
  }
  return {
    title: "Paths",
    // shortcut: these topics fit the only pathway file (the default program); build them from the file when a second program gets one.
    description: `Suggested course paths for the ${name} program: machine learning, systems, data engineering, robotics and general software engineering.`,
    alternates: { canonical: routes.paths },
  };
}

export default async function PathwaysPage({ params }: Props) {
  const { key, catalog, routes } = await readProgram(params);
  return <>
    <PathwaysWorkspace />
    {programPathways(key).length > 0 && <div className="static-page course-index"><PathwayList catalogKey={key} catalog={catalog} routes={routes} /></div>}
  </>;
}
