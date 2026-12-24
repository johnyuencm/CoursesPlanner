"use client";

import { useCallback, useEffect, useState } from "react";
import type { ProgramRoadmap } from "@/lib/types";
import { ExploreHeading } from "@/components/explore-heading";
import { RoadmapSelector } from "@/components/roadmap-selector";
import { LoadingPlaceholder } from "@/components/catalog-state";
import { SlowLoadContext, useSlowLoad } from "@/components/ui";

type MapView = typeof import("@/components/course-graph").FocusedCourseGraph;

// Set once per tab, so a later visit shows the map in its first render.
let mapView: MapView | null = null;

/**
 * The map view, or null while its code loads. The map code reads the browser, so it does not run on the server.
 * Not next/dynamic with `ssr: false`: vinext mounts a new Suspense fallback for it after hydration, and React holds the content
 * of a fallback until 300 ms after it. So the loading box showed on a fast load (#331, #265).
 * A code load that fails goes to the nearest error boundary, as with next/dynamic.
 */
function useMapView() {
  const [loaded, setLoaded] = useState<{ view: MapView } | { error: unknown } | null>(() => (mapView ? { view: mapView } : null));
  useEffect(() => {
    // The code can land between the first render and this effect, so the view takes it here too.
    // A view that has it from its first render keeps that state, so it does not render again.
    const view = mapView;
    if (view) { setLoaded((previous) => previous ?? { view }); return; }
    let mounted = true;
    import("@/components/course-graph").then(
      (graph) => {
        mapView = graph.FocusedCourseGraph;
        if (mounted) setLoaded({ view: mapView });
      },
      (error: unknown) => {
        // Also logged here: a view that the user left does not throw it.
        console.error("The course map code did not load", error);
        if (mounted) setLoaded({ error });
      },
    );
    return () => { mounted = false; };
  }, []);
  if (loaded && "error" in loaded) throw loaded.error;
  return loaded?.view ?? null;
}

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
  const CourseGraph = useMapView();
  return <>
    <RoadmapSelector onRoadmapChange={setRoadmap} />
    <p className="sr-only" role="status">{landed && load.shown && "Course map loaded."}</p>
    {/* The fallback is what the map shows while the catalog loads, so nothing moves when the map code lands before the catalog (#149).
        The map reads ?focus= itself. This view does not read the URL, so its heading and the fallback are in the server HTML (#162). */}
    <SlowLoadContext.Provider value={load}>{CourseGraph ? <CourseGraph roadmap={roadmap} onLanded={markLanded} /> : <><ExploreHeading /><LoadingPlaceholder /></>}</SlowLoadContext.Provider>
  </>;
}
