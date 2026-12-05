import { isUnknownProgramPath } from "./course-pages";

// Static 404 for an unknown program or course path (#110). Rendering `global-not-found` through vinext
// cost p50 7 ms CPU, over the 6 ms target; this string costs almost nothing. Keep the words equal to app/global-not-found.tsx. This page has inline style only (no globals.css).
const HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found · Course Map</title><meta name="robots" content="noindex"><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.ico" sizes="32x32"></head><body><main style="max-width:36rem;margin:4rem auto;padding:0 1rem"><h1>Page not found</h1><p>This page does not exist in the course map.</p><p><a href="/">Pick a college and program</a></p></main></body></html>`;

/** The static 404 for a program path with no page. Any other path gets null, and worker.ts then calls vinext. */
export function unknownPageResponse(pathname: string, pages: ReadonlySet<string>): Response | null {
  if (!isUnknownProgramPath(pathname, pages)) return null;
  return new Response(HTML, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}
