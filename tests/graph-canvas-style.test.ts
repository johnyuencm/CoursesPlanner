import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load } from "cheerio";
import { GraphCanvas } from "../components/graph-canvas";

const read = (...parts: string[]) => readFileSync(path.join(process.cwd(), ...parts), "utf8");

test("the program map stays light when the OS is in dark mode (@xyflow/react 13, 2026-12-11 review)", () => {
  // XYFlow 13 sets ".react-flow { color-scheme: light dark }" and light-dark() colors: with no "light" class, a dark OS paints the map #141414.
  assert.match(read("node_modules", "@xyflow", "react", "dist", "style.css"), /color-scheme: light dark/);
  const html = renderToStaticMarkup(createElement(GraphCanvas, {
    nodes: [], edges: [], nodeTypes: {}, selectedCode: "", zoom: 1, fitRequest: 0,
    acknowledgedFitRequest: { current: 0 }, onZoomChange: () => {},
  }));
  const flow = load(html)(".react-flow");
  assert.equal(flow.length, 1, "the map renders one XYFlow root");
  assert.ok(flow.hasClass("light"), `the XYFlow root has the "light" class: ${flow.attr("class")}`);
});

test("the XYFlow layer comes after the Tailwind layers, so preflight does not reset its borders and spacing (2026-12-11 review)", () => {
  // XYFlow 13 puts its stylesheet in "@layer xyflow". The first stylesheet to name a layer puts it first, and the first layer is the weakest.
  assert.match(read("node_modules", "@xyflow", "react", "dist", "style.css"), /^@layer xyflow \{/);
  const imports = [...read("app", "layout.tsx").matchAll(/^import\s+"([^"]+\.css)";/gm)].map((match) => match[1]);
  assert.deepEqual(imports, ["./globals.css", "@xyflow/react/dist/style.css"], "globals.css (Tailwind layers) is imported first");
});
