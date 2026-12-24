// Compare two `npm audit --json` files: each finding (package, severity) and the advisory IDs under it.
import { readFileSync } from "node:fs";
const load = (f) => {
  const j = JSON.parse(readFileSync(f, "utf8"));
  const rows = Object.values(j.vulnerabilities).map((v) => `${v.name} ${v.severity} ${v.via.map((x) => (typeof x === "string" ? x : x.url.split("/").pop())).sort().join(",")}`).sort();
  return { rows, meta: j.metadata.vulnerabilities };
};
const [a, b] = process.argv.slice(2).map(load);
console.log("A:", JSON.stringify(a.meta));
console.log("B:", JSON.stringify(b.meta));
console.log(a.rows.join("\n"));
console.log(JSON.stringify(a.rows) === JSON.stringify(b.rows) ? "SAME findings and advisories" : "DIFFERENT");
process.exit(JSON.stringify(a.rows) === JSON.stringify(b.rows) ? 0 : 1);
