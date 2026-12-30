// Prints the student-facing texts that #330 changes, so the record can show them before and after.
// Run: npx tsx artifacts/reviews/logs-330/texts.tsx
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PrerequisiteChainView } from "../../../components/target-path";
import { emptyPlan, previewChainInsert } from "../../../lib/plan";
import { readProgramCatalog } from "../../../lib/program-catalog";
import { getEligibility } from "../../../lib/validation";

const plain = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

async function main() {
  const cards: [string, string][] = [
    ["northeastern/cybersecurity-ms-429a5fa183", "CY 5200"],
    ["northeastern/computer-science-mscs-sea-8b0d00dbda", "CS 5330"],
    ["northeastern/data-science-ms-ptl-0da0db71be", "GE 1111"],
    ["northeastern/computer-science-mscs-sea-8b0d00dbda", "CIS 200M"],
  ];
  for (const [key, code] of cards) {
    const catalog = await readProgramCatalog(key);
    const preview = previewChainInsert(code, catalog.courses, emptyPlan(), catalog);
    const html = renderToStaticMarkup(createElement(PrerequisiteChainView, { preview, kicker: `Path to ${code}`, onSelectCode: () => {}, onApply: () => {}, applyEnabled: true }));
    console.log(`== ${code} path card (${key.split("/")[1]})`);
    console.log(plain(html));
    const course = catalog.courses.find((item) => item.code === code);
    if (course) console.log(`-- reasons: ${JSON.stringify(getEligibility(course, new Set()).reasons)}`);
  }
}
main();
