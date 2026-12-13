// Live text walk for #141 (docs/reviews/2026-12-12-issue141-verification.md).
// Run: npm run build, then npx wrangler dev --config dist/server/wrangler.json --port 3141 --ip 127.0.0.1,
// then NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-12-issue141-live-walk.cjs > walk.json
// It loads the planner of each published program at two widths and prints the plan check text as JSON.
const { chromium } = require("playwright");

const BASE = "http://127.0.0.1:3141";
const PROGRAMS = [
  ["MSCS Seattle", "northeastern/computer-science-mscs-sea-8b0d00dbda"],
  ["MSCS Boston", "northeastern/computer-science-mscs-976b977119"],
  ["MSCS Align", "northeastern/computer-science-mscs-align-a4f8db6b17"],
  ["Cybersecurity", "northeastern/cybersecurity-ms-429a5fa183"],
  ["Data Science (Portland)", "northeastern/data-science-ms-ptl-0da0db71be"],
];
const VIEWPORTS = [{ width: 1280, height: 900 }, { width: 390, height: 844 }];

async function waitForServer() {
  const end = Date.now() + 120_000;
  while (Date.now() < end) {
    try {
      const response = await fetch(`${BASE}/`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("server did not start");
}

(async () => {
  await waitForServer();
  const browser = await chromium.launch();
  const rows = [];
  let outside = 0;
  for (const [name, key] of PROGRAMS) {
    for (const viewport of VIEWPORTS) {
      const page = await browser.newPage({ viewport });
      const messages = [];
      page.on("console", (message) => { if (["error", "warning"].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`); });
      page.on("pageerror", (error) => messages.push(`pageerror: ${error.message}`));
      await page.route("**/*", (route) => {
        if (new URL(route.request().url()).hostname === "127.0.0.1") return route.continue();
        outside += 1;
        return route.abort();
      });
      const response = await page.goto(`${BASE}/${key}/planner`, { waitUntil: "networkidle" });
      await page.waitForSelector("#plan-issue-rail h2", { timeout: 60_000 });
      const data = await page.evaluate(() => {
        const text = (selector) => document.querySelector(selector)?.textContent?.replace(/\s+/g, " ").trim() ?? null;
        const main = document.querySelector("main")?.innerText ?? "";
        return {
          heading: text(".page-heading .page-description"),
          card: [...document.querySelectorAll('[aria-label="Plan status"] .status-card')].map((card) => card.innerText.replace(/\s+/g, " ").trim())[1] ?? null,
          // Fix round (TL+PM B1): the Plan validity card text.
          validity: [...document.querySelectorAll(".status-card")].find((card) => card.querySelector(".status-kicker")?.textContent === "Plan validity")?.innerText.replace(/\s+/g, " ").trim() ?? null,
          railHeading: text("#plan-issue-rail h2"),
          railClear: text("#plan-issue-rail .audit-clear"),
          meta: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? null,
          termOrder: /term order/i.test(main),
          catalogBased: /catalog-based checks/i.test(main),
          auditSentences: main.split(/(?<=[.!?])\s+/).filter((sentence) => /audit/i.test(sentence)),
          sideScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });
      rows.push({ name, viewport: `${viewport.width}x${viewport.height}`, status: response?.status(), ...data, messages });
      await page.close();
    }
  }
  await browser.close();
  console.log(JSON.stringify({ outside, rows }, null, 2));
})().catch((error) => { console.error(error); process.exit(1); });
