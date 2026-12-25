// The Worker bundle loop of docs/security/audit-decisions.md (#321; PR #323 review, item TL323-3). "bundle 0" means "the
// package is not in the Worker" only when the string stays in each build that has code of the package.
// This test covers only the builds of USES.
// A bundler drops unused code, and the strings in it.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { build, type Rollup } from "vite";

/** One module for each way to use the packages of the loop. The repo uses cheerio through `load`. */
const USES = [
  'import { load } from "cheerio"; export default load;',
  'import { stringStream } from "cheerio"; export default stringStream;',
  'import { ImageResponse } from "@vercel/og"; export default ImageResponse;',
  'import satori from "satori"; export default satori;',
  'import WebSocket from "ws"; export default WebSocket;',
  'import { minify } from "terser"; export default minify;',
];

/** The minified build of one module: its code, and whether it has code of a package. */
async function bundle(use: string) {
  const { output } = (await build({
    configFile: false,
    publicDir: false,
    logLevel: "error",
    plugins: [{ name: "use", resolveId: (id) => (id.endsWith("use-entry") ? "\0use" : undefined), load: (id) => (id === "\0use" ? use : undefined) }],
    ssr: { noExternal: true },
    build: { ssr: "use-entry", write: false, minify: true },
  })) as Rollup.RollupOutput;
  const chunks = output.filter((file) => file.type === "chunk");
  const modules = chunks.flatMap((chunk) => Object.entries(chunk.modules));
  return {
    use,
    code: chunks.map((chunk) => chunk.code).join("\n"),
    has: (pkg: string) => modules.some(([id, { renderedLength }]) => renderedLength > 0 && id.includes(`/node_modules/${pkg}/`)),
  };
}

test("each build of USES keeps the loop string of each package that it has code of (#321, TL323-3)", async () => {
  const doc = readFileSync(path.join(process.cwd(), "docs", "security", "audit-decisions.md"), "utf8");
  const loop = /<<'EOF'\n([\s\S]*?)\nEOF\n/.exec(doc);
  assert.ok(loop, "no Worker bundle loop with a here-document");
  const builds = await Promise.all(USES.map(bundle));
  for (const [pkg, text] of loop[1].split("\n").map((line) => line.split("|"))) {
    const used = builds.filter(({ has }) => has(pkg));
    assert.ok(used.length > 0, `no build has code of ${pkg}. Add a module that uses it to USES in tests/audit-loop-strings.test.ts`);
    for (const { use, code } of used) assert.ok(code.includes(text), `${pkg}: the build of '${use}' has code of the package, but not "${text}". Choose a string from code that this build keeps`);
  }
});
