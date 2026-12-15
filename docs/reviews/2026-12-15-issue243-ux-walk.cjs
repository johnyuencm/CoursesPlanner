// User advocate walk for #243 on the production runtime. It walks as a student and prints what it sees. It is a record, not a gate: it always exits 0 when it runs.
// Steps:
//   A. Keyboard only on /courses (1280 px): Tab from the top to the first "Set as target", Enter, then what a screen reader gets, the next Tab, Shift+Tab, Enter again.
//   B. The course dialog: open a course, Tab to "Set as target", Enter, focus, Escape.
//   C. The Explore inspector: /explore?focus=<code>, "Set as target" with the keyboard.
//   D. Where a student changes the target later: the "My Target" field in the top bar and "Clear target" on /planner and /explore, at 390, 1280 and 1440 px.
//   E. Mouse and touch at 390, 1280 and 1440 px: press, hover, focus ring, contrast of "Current target", and a screenshot of the first footers.
// Run from the repository root, with wrangler dev on the build (see 2026-12-15-issue243-live-proof.cjs):
//   node docs/reviews/2026-12-15-issue243-ux-walk.cjs http://127.0.0.1:3443 [screenshot dir]
const { chromium } = require("playwright");

const [base, shots] = process.argv.slice(2);
if (!base) { console.error("Usage: node docs/reviews/2026-12-15-issue243-ux-walk.cjs <base URL> [screenshot dir]"); process.exit(2); }
const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const P = `/${CATALOG}`;
const log = (...parts) => console.log(parts.join(" "));

async function open(browser, width, touch, path) {
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 800 }, hasTouch: touch, isMobile: touch && width < 500 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}${P}${path}`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  return { context, page, errors };
}

// The focused element, as a student sees and hears it.
const focused = (page) => page.evaluate(() => {
  const a = document.activeElement;
  const card = a.closest(".course-card");
  return {
    tag: a.tagName, text: (a.innerText || "").trim().slice(0, 40), ariaDisabled: a.getAttribute("aria-disabled"),
    ring: a.matches(":focus-visible") ? getComputedStyle(a).outlineStyle + " " + getComputedStyle(a).outlineWidth : "no :focus-visible",
    card: card?.querySelector(".course-code")?.textContent.trim() ?? null,
  };
});
// What Chrome gives a screen reader for the focused node.
async function heard(page) {
  const cdp = await page.context().newCDPSession(page);
  const { result } = await cdp.send("Runtime.evaluate", { expression: "document.activeElement" });
  const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { objectId: result.objectId, fetchRelatives: false });
  const node = nodes.find((n) => !n.ignored) ?? nodes[0];
  const props = (node.properties ?? []).filter((p) => ["disabled", "focused", "pressed"].includes(p.name)).map((p) => `${p.name}=${p.value.value}`);
  return `${node.role?.value} "${node.name?.value}" ${props.join(" ")}`;
}
const target = (page) => page.evaluate((catalog) => localStorage.getItem(`coursesplanner:v2:${catalog}:course-target`), CATALOG);
const topField = (page) => page.locator('input[aria-label="Target course"]').inputValue().catch(() => "(no field)");
const live = (page) => page.evaluate(() => [...document.querySelectorAll("[aria-live],[role=status],[role=alert]")].map((e) => e.textContent.trim()).filter(Boolean).join(" | ") || "(empty)");

async function walkKeyboard(browser) {
  log("\n== A. Keyboard only, /courses, 1280 px ==");
  const { context, page, errors } = await open(browser, 1280, false, "/courses");
  await page.locator(".course-card-footer").first().waitFor();
  let tabs = 0;
  for (; tabs < 200; tabs++) {
    await page.keyboard.press("Tab");
    if ((await focused(page)).text === "Set as target") break;
  }
  const before = await focused(page);
  log(`Tabs from the top to the first "Set as target": ${tabs + 1} (card ${before.card})`);
  log(`Before Enter: ${JSON.stringify(before)} | AX: ${await heard(page)}`);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  log(`After Enter: ${JSON.stringify(await focused(page))}`);
  log(`  AX: ${await heard(page)}`);
  log(`  stored target: ${await target(page)} | top bar "My Target": ${await topField(page)} | live regions: ${await live(page)}`);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  log(`Enter and Space again on "Current target": target ${await target(page)}, focus ${JSON.stringify(await focused(page))}`);
  await page.keyboard.press("Tab");
  log(`Next Tab: ${JSON.stringify(await focused(page))}`);
  await page.keyboard.press("Shift+Tab");
  log(`Shift+Tab back: ${JSON.stringify(await focused(page))} | AX: ${await heard(page)}`);
  const hover = await page.locator(".course-card .target-button[aria-disabled=true]").evaluate((e) => getComputedStyle(e).cursor);
  log(`Cursor on "Current target": ${hover}`);
  log(`Page errors: ${errors.length ? errors.join(" | ") : "none"}`);
  await context.close();
}

async function walkDialog(browser) {
  log("\n== B. Course dialog, 1280 px, keyboard ==");
  const { context, page } = await open(browser, 1280, false, "/courses");
  const title = page.locator(".course-title-button").first();
  await title.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  let tabs = 0;
  for (; tabs < 80; tabs++) {
    await page.keyboard.press("Tab");
    if ((await focused(page)).text === "Set as target") break;
  }
  log(`Tabs inside the dialog to "Set as target": ${tabs + 1}`);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  log(`After Enter: ${JSON.stringify(await focused(page))} | AX: ${await heard(page)} | in dialog: ${await page.evaluate(() => !!document.activeElement.closest("[role=dialog]"))}`);
  log(`Dialog footer text: ${(await page.locator(".modal-footer").innerText()).replace(/\s+/g, " ")}`);
  if (shots) await page.screenshot({ path: `${shots}/dialog-1280-after.png` });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  log(`After Escape: ${JSON.stringify(await focused(page))}`);
  const footerLabel = await page.locator(".course-card").first().locator(".course-card-footer").innerText();
  log(`Card behind the dialog now shows: ${footerLabel.replace(/\s+/g, " ")}`);
  await context.close();
}

async function walkInspector(browser) {
  log("\n== C. Explore inspector, 1280 px, keyboard ==");
  const { context, page, errors } = await open(browser, 1280, false, "/explore?focus=CS%205010");
  const button = page.locator(".inspector-actions .target-button");
  const found = await button.waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
  if (!found) { log("No inspector target button found"); await context.close(); return; }
  await button.focus();
  log(`Before: ${JSON.stringify(await focused(page))}`);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  log(`After Enter: ${JSON.stringify(await focused(page))} | AX: ${await heard(page)} | target ${await target(page)}`);
  log(`"Clear target" buttons on the page: ${await page.getByRole("button", { name: "Clear target" }).count()}`);
  if (shots) await page.screenshot({ path: `${shots}/inspector-1280-after.png` });
  log(`Page errors: ${errors.length ? errors.join(" | ") : "none"}`);
  await context.close();
}

async function walkChangeLater(browser) {
  log("\n== D. Change the target later ==");
  for (const width of [390, 1280, 1440]) {
    const { context, page } = await open(browser, width, width < 500, "/courses");
    await page.locator(".course-card-footer").first().waitFor();
    await page.locator(".course-card .target-button").first().click();
    const field = page.locator('input[aria-label="Target course"]');
    const visible = await field.isVisible().catch(() => false);
    const box = visible ? await field.boundingBox() : null;
    log(`${width} px: top bar "My Target" visible ${visible}${box ? ` at y ${Math.round(box.y)}, ${Math.round(box.width)} px wide` : ""}, value ${await topField(page)}`);
    // Change it with the field, as a student who wants another course.
    if (visible) {
      await field.fill("CS 5800");
      await field.press("Enter");
      await page.waitForTimeout(300);
      log(`  after typing CS 5800 in the field: stored ${await target(page)}, cards with "Current target": ${await page.locator(".course-card .target-button[aria-disabled=true]").count()}`);
    }
    for (const path of ["/planner", "/explore"]) {
      await page.goto(`${base}${P}${path}`);
      await page.waitForLoadState("networkidle").catch(() => {});
      const clear = page.getByRole("button", { name: "Clear target" });
      log(`  ${path}: "Clear target" count ${await clear.count()}, first visible ${await clear.first().isVisible().catch(() => false)}`);
    }
    await context.close();
  }
}

// WCAG relative luminance contrast of two rgb() strings.
const contrast = (fg, bg) => {
  const lum = (c) => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100;
};

async function walkPointer(browser) {
  log("\n== E. Mouse and touch ==");
  for (const width of [390, 1280, 1440]) {
    for (const touch of [false, true]) {
      const { context, page, errors } = await open(browser, width, touch, "/courses");
      await page.locator(".course-card-footer").first().waitFor();
      const btn = page.locator(".course-card .target-button").nth(1);
      await btn.scrollIntoViewIfNeeded();
      const w0 = (await btn.boundingBox()).width;
      if (touch) await btn.tap(); else await btn.click();
      await page.waitForTimeout(300);
      const after = await btn.evaluate((e) => {
        const card = e.closest(".course-card");
        const s = getComputedStyle(e);
        return { text: e.innerText.trim(), ariaDisabled: e.getAttribute("aria-disabled"), focus: document.activeElement === e, ring: e.matches(":focus-visible"), color: s.color, bg: getComputedStyle(card).backgroundColor, cursor: s.cursor, minH: Math.round(e.getBoundingClientRect().height) };
      });
      const w1 = (await btn.boundingBox()).width;
      if (!touch) await btn.hover();
      const rows = await page.locator(".course-card").nth(1).locator(".course-card-footer").evaluate((f) => new Set([...f.children].map((c) => Math.round(c.getBoundingClientRect().top))).size);
      log(`${width} px ${touch ? "touch" : "mouse"}: "${after.text}" aria-disabled=${after.ariaDisabled}, focused ${after.focus}, focus ring ${after.ring}, width ${Math.round(w0)} to ${Math.round(w1)} px, height ${after.minH} px, footer rows ${rows}, cursor ${after.cursor}, contrast ${contrast(after.color, after.bg)}:1 (${after.color} on ${after.bg}), errors ${errors.length}`);
      if (shots) {
        await page.locator(".course-card").nth(1).evaluate((c) => c.scrollIntoView({ block: "center", behavior: "instant" }));
        await page.screenshot({ path: `${shots}/courses-${width}-${touch ? "touch" : "mouse"}.png` });
      }
      await context.close();
    }
  }
}

(async () => {
  const browser = await chromium.launch();
  for (const step of [walkKeyboard, walkDialog, walkInspector, walkChangeLater, walkPointer]) {
    await step(browser).catch((error) => log(`${step.name} could not run: ${error.message.split("\n")[0]}`));
  }
  await browser.close();
})().catch((error) => { console.error(error); process.exit(2); });
