import type { MetadataRoute } from "next";
import { CATALOGS } from "@/lib/catalog-key";
import { readProgramCatalog } from "@/lib/program-catalog";
import { SITE_URL, programPagePaths } from "@/lib/course-pages";
import { programPathways } from "@/lib/pathways";
import { programRoutes } from "@/lib/routes";

/**
 * The program picker (`/`) and every page of every published program. Plan is left out: it has no catalog text of its own.
 * Paths is left out of a program with no pathway file: its page is an empty state (#73).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const programs = await Promise.all(Object.keys(CATALOGS).map(async (key) => ({ key, catalog: await readProgramCatalog(key) })));
  const lastModified = new Date(Math.max(...programs.map(({ catalog }) => Date.parse(catalog.lastUpdated))));
  return [{ url: `${SITE_URL}/`, lastModified }, ...programs.flatMap(({ key, catalog }) => {
    const routes = programRoutes(key);
    const paths = programPathways(key).length > 0;
    const edited = new Date(catalog.lastUpdated);
    return programPagePaths(key, catalog)
      .filter((path) => path !== routes.plan && (paths || path !== routes.paths))
      .map((path) => ({ url: `${SITE_URL}${path}`, lastModified: edited }));
  })];
}
