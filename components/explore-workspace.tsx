"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import type { ProgramRoadmap } from "@/lib/types";
import { ExploreHeading } from "@/components/explore-heading";
import { RoadmapSelector } from "@/components/roadmap-selector";
import { LoadingPlaceholder } from "@/components/catalog-state";
import { SlowLoadContext, useSlowLoad } from "@/components/ui";

// The fallback is what the map shows while the catalog loads, so nothing moves when the map code lands before the catalog (#149).
// The map reads ?focus= itself. This view does not read the URL, so its heading and the fallback are in the server HTML (#162).
const CourseGraph = dynamic(() => import("@/components/course-graph").then((graph) => graph.FocusedCourseGraph), { ssr: false, loading: () => <><ExploreHeading /><LoadingPlaceholder /></> });

export function ExploreWorkspace() {
  const [roadmap, setRoadmap] = useState<ProgramRoadmap | null>(null);
  // When the map replaces the loading state, a screen reader hears it once (#211), as on the planner board (#153).
  // The view waits for the catalog, the map code, or both. It says so only after the loading state said its text (#212).
  // The loading state can mount again while the view waits (fallback, then the map's own), so it reads the view clock, not its own.
  // The region is outside the map code, because the map code can land after the catalog (on a first visit, it often does). So it is in the page, silent, before its text changes.
  const [landed, setLanded] = useState(false);
  const load = useSlowLoad(!landed);
  // Stable, so the map effect runs only when the catalog changes, not after each render of this view.
  const markLanded = useCallback(() => setLanded(true), []);
  return <>
    <RoadmapSelector onRoadmapChange={setRoadmap} />
    <p className="sr-only" role="status">{landed && load.shown && "Course map loaded."}</p>
    <SlowLoadContext.Provider value={load}><CourseGraph roadmap={roadmap} onLanded={markLanded} /></SlowLoadContext.Provider>
  </>;
}
