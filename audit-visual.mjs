// Visual benchmark audit for Pilotfolio (Strategy Lab).
// Renders every view at 390px and 1280px, screenshots each, and reports:
//  - document horizontal overflow
//  - any element whose content is clipped horizontally (scrollWidth > clientWidth)
//  - SVG <text> elements that overlap each other (dropped/overlapping chart labels)
//  - SVG <text> extending outside its svg viewBox (clipped labels)
import { chromium } from "@playwright/test";
import fs from "fs";

const BASE = "http://localhost:37931";
const OUT = "/tmp/pilotfolio-audit";
fs.mkdirSync(OUT, { recursive: true });

const VIEWS = [
  ["home", "Home"],
  ["leaderboard", "Leaderboard"],
  ["signals", "Today's signals"],
  ["paper", "Paper account"],
  ["lab", "History Lab"],
  ["builder", "Rule builder"],
  ["learn", "Learn & brokers"],
];

const CHECKS = `
(() => {
  const out = { docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, clipped: [], svgTextIssues: [] };
  // Clipped elements: content wider than the box, visible overflow
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.overflowX === "visible" || cs.overflowX === "auto" || cs.overflowX === "scroll") {
      // auto/scroll containers are intentional (table-responsive); only flag
      // when the element itself is NOT a scroll container and text is cut
      if (cs.overflowX !== "visible") continue;
    }
    if (el.scrollWidth > el.clientWidth + 1 && el.children.length === 0) {
      const r = el.getBoundingClientRect();
      if (r.width > 0) out.clipped.push({ tag: el.tagName, cls: (el.className.baseVal ?? el.className ?? "").toString().slice(0, 60), text: (el.textContent ?? "").trim().slice(0, 60), sw: el.scrollWidth, cw: el.clientWidth });
    }
  }
  // SVG text: overlap + out-of-viewBox
  for (const svg of document.querySelectorAll("svg")) {
    const sr = svg.getBoundingClientRect();
    if (sr.width === 0) continue;
    const texts = [...svg.querySelectorAll("text")].map((t) => {
      const r = t.getBoundingClientRect();
      return { t: (t.textContent ?? "").trim(), x0: r.x, x1: r.x + r.width, y0: r.y, y1: r.y + r.height };
    }).filter((x) => x.t);
    for (let i = 0; i < texts.length; i++) {
      const a = texts[i];
      if (a.x0 < sr.x - 1 || a.x1 > sr.x + sr.width + 1 || a.y0 < sr.y - 1 || a.y1 > sr.y + sr.height + 1) {
        out.svgTextIssues.push({ kind: "outside-svg", text: a.t, svg: svg.getAttribute("aria-label") ?? "" });
      }
      for (let j = i + 1; j < texts.length; j++) {
        const b = texts[j];
        const overlapX = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
        const overlapY = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
        if (overlapX > 2 && overlapY > 2) out.svgTextIssues.push({ kind: "overlap", a: a.t, b: b.t });
      }
    }
  }
  return out;
})()
`;

(async () => {
  const browser = await chromium.launch();
  for (const [w, h] of [[390, 844], [1280, 900]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errors = [];
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push("console: " + m.text()); });
    await page.goto(BASE, { waitUntil: "networkidle" });
    for (const [id, name] of VIEWS) {
      await page.getByRole("button", { name }).first().click();
      await page.waitForTimeout(600);
      const checks = await page.evaluate(CHECKS);
      await page.screenshot({ path: `${OUT}/${w}-${id}.png`, fullPage: true });
      console.log(`=== ${w}px ${name} ===`);
      console.log("docOverflow:", checks.docOverflow, "| clipped:", JSON.stringify(checks.clipped.slice(0, 12)), "| svgText:", JSON.stringify(checks.svgTextIssues.slice(0, 12)));
      console.log("consoleErrors:", JSON.stringify(errors));
      errors.length = 0;
    }
    // Leaderboard drawer at 390px
    await page.getByRole("button", { name: "Leaderboard" }).first().click();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "Details" }).first().click();
    await page.waitForTimeout(500);
    const dChecks = await page.evaluate(CHECKS);
    await page.screenshot({ path: `${OUT}/${w}-drawer.png`, fullPage: true });
    console.log(`=== ${w}px drawer ===`);
    console.log("docOverflow:", dChecks.docOverflow, "| clipped:", JSON.stringify(dChecks.clipped.slice(0, 12)), "| svgText:", JSON.stringify(dChecks.svgTextIssues.slice(0, 12)));
    await page.keyboard.press("Escape");
    await page.close();
  }
  await browser.close();
  console.log("DONE");
})();
