"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import type { ProgramRoadmap } from "@/lib/types";
import { useApp } from "@/components/app-provider";
import { ExploreHeading } from "@/components/explore-heading";
import { RoadmapSelector } from "@/components/roadmap-selector";
import { LoadingState } from "@/components/ui";
import { catalogCodeGrammar } from "@/lib/course-code";
import { parseExploreFocus } from "@/lib/routes";

// The fallback is what the map shows while the catalog loads, so nothing moves when the map code lands before the catalog (#149).
// After the first view loads the map code, the next views have it at once, so they show no loading state for it.
let mapCodeLoaded = false;
const CourseGraph = dynamic(() => import("@/components/course-graph").then((graph) => { mapCodeLoaded = true; return graph; }), { ssr: false, loading: () => <><ExploreHeading /><LoadingState /></> });

export function ExploreWorkspace() {
  const params = useSearchParams();
  const { catalog } = useApp();
  const [roadmap, setRoadmap] = useState<ProgramRoadmap | null>(null);
  // When the map replaces the loading state, a screen reader hears it once (#211), as on the planner board (#153).
  // The view waits for the catalog, the map code, or both. A view that has both when it mounts shows no loading state and says nothing.
  // The region is outside the map code, because the map code can land after the catalog (on a first visit, it often does). So it is in the page, silent, before its text changes.
  const [waited] = useState(!catalog || !mapCodeLoaded);
  const [landed, setLanded] = useState(false);
  // Stable, so the map effect runs only when the catalog changes, not after each render of this view.
  const markLanded = useCallback(() => setLanded(true), []);
  // The URL focus applies to the app catalog only (course-graph ignores it while a roadmap is open).
  const requestedFocus = parseExploreFocus(params.get("focus"), catalogCodeGrammar(catalog));
  return <>
    <RoadmapSelector onRoadmapChange={setRoadmap} />
    <p className="sr-only" role="status">{landed && waited && "Course map loaded."}</p>
    <CourseGraph roadmap={roadmap} requestedFocus={requestedFocus} onLanded={markLanded} />
  </>;
}
