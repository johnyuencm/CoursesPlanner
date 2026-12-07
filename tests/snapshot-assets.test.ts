import { strict as assert } from "node:assert";
import { register } from "node:module";
import path from "node:path";
import test from "node:test";

import { snapshotAsset } from "../lib/snapshot-assets";

// The Worker reads each published file through its ASSETS binding, the platform boundary.
// Node has no binding, so fake `cloudflare:workers`: one body per asset path, else a 404.
const bodies = new Map<string, string>();
Object.assign(globalThis, {
  fakeAssets: {
    fetch: async (url: string) => {
      const body = bodies.get(new URL(url).pathname);
      return body === undefined ? new Response(null, { status: 404 }) : new Response(body);
    },
  },
});
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(specifier, context, next) {
  return specifier === "cloudflare:workers"
    ? { url: "data:text/javascript,export const env = { ASSETS: globalThis.fakeAssets };", format: "module", shortCircuit: true }
    : next(specifier, context);
}`)}`);
bodies.set("/_snapshots/manifest.json", JSON.stringify({ files: ["data/catalog.json", "data/catalogs/northeastern/programs.json"] }));
const repoFile = (file: string) => path.join(process.cwd(), file);

test("the Worker reads a listed snapshot asset that is valid JSON", async () => {
  bodies.set("/_snapshots/data/catalog.json", JSON.stringify({ id: "neu-mscs-seattle" }));
  assert.deepEqual(await snapshotAsset(repoFile("data/catalog.json")), { id: "neu-mscs-seattle" });
  // The manifest does not list this file, so the Worker does not ask for it.
  assert.equal(await snapshotAsset(repoFile("data/published.json")), undefined);
});

test("an asset body that is not JSON is a failed fetch: the error names the asset, and the next request tries again (#151, #155)", async () => {
  const file = repoFile("data/catalogs/northeastern/programs.json");
  bodies.set("/_snapshots/data/catalogs/northeastern/programs.json", "<!doctype html><p>Not found</p>");
  // A plain Error, as for an answer that is not OK. So the log names the asset, not only a JSON position.
  await assert.rejects(snapshotAsset(file), {
    name: "Error",
    message: /^Snapshot asset data\/catalogs\/northeastern\/programs\.json is not JSON: /,
  });
  // The isolate keeps no failed fetch. A later request reads the asset again.
  bodies.set("/_snapshots/data/catalogs/northeastern/programs.json", JSON.stringify({ version: 1 }));
  assert.deepEqual(await snapshotAsset(file), { version: 1 });
});
