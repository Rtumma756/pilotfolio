#!/usr/bin/env node
// Pilotfolio audit check (2026-12-22, reconciled onto main same day:
// landing at /, app shell at app/app/page.tsx, Genie voice helper).
// Static assertions for the audit fix:
// security headers/CSP, Beta + paper-only/not-advice labels, 44px touch
// targets, 390px overflow guard, guest-UAT fixes (modal/dark/stale/dates/
// drawdown/labels/deep-links/Canada), and unchanged scoring inputs.
// Run: npm run audit:check   (exit 1 on any failure)
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
let failures = 0;
const check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failures += 1;
};

// --- Source inventory: what the CSP/Permissions-Policy must (not) allow ----
const srcFiles = [];
const walk = (dir) => {
  for (const f of readdirSync(join(root, dir), { withFileTypes: true })) {
    const rel = join(dir, f.name);
    if (f.isDirectory()) walk(rel);
    else if (/\.(ts|tsx|css)$/.test(f.name)) srcFiles.push(rel);
  }
};
for (const dir of ["app", "components", "lib"]) walk(dir);
const src = srcFiles.map(read).join("\n");

// Mutating surface is exactly the two Genie API routes from main (token
// mint + TTS; key server-side only). Any other API route appearing means
// this check + CSP must be re-audited before shipping. Both routes sit
// behind lib/api-guard.ts (InvestEasy-style same-origin/CSRF + JSON-only
// + body cap) — asserted below.
check("app/api is exactly the two Genie routes",
  existsSync(join(root, "app/api/genie-live-token/route.ts")) &&
  existsSync(join(root, "app/api/genie-tts/route.ts")) &&
  readdirSync(join(root, "app/api")).sort().join(",") === "genie-live-token,genie-tts");
check("client fetch only to same-origin Genie APIs",
  [...src.matchAll(/fetch\(\s*["']([^"']+)["']/g)].every((m) => m[1].startsWith("/api/genie-")));
check("only external origin in source is Gemini API (server routes)",
  [...src.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].every((m) => m[1] === "generativelanguage.googleapis.com"));

// Genie needs mic (Talk) + blob AudioWorklet; camera etc. stay denied.
check("Genie mic present (getUserMedia/SpeechRecognition)", /getUserMedia/.test(src) && /SpeechRecognition/.test(src));
check("no MediaRecorder / camera capture", !/MediaRecorder|facingMode/.test(src));
check("no Web Workers (AudioWorklet blob only)", !/new\s+Worker\s*\(/.test(src));

// --- Security headers -------------------------------------------------------
const config = read("next.config.ts");
check("poweredByHeader disabled (no X-Powered-By)", /poweredByHeader:\s*false/.test(config));
check("headers applied to all routes (/:path*)", config.includes('source: "/:path*"'));
for (const h of [
  "Content-Security-Policy",
  "X-Frame-Options",
  "X-Content-Type-Options",
  "Referrer-Policy",
  "Permissions-Policy",
  "Strict-Transport-Security",
  "Cross-Origin-Opener-Policy",
  "Cross-Origin-Resource-Policy",
]) {
  check(`header present: ${h}`, config.includes(`"${h}"`));
}
for (const d of [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self' wss://generativelanguage.googleapis.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
]) {
  check(`CSP directive: ${d}`, config.includes(d));
}
check("CSP has no 'unsafe-eval' directive", !config.includes("'unsafe-eval'"));
check("CSP has no wildcard source", !/["']\*/.test(config));
check("Permissions-Policy mic self-only (Genie Talk), never wildcard", config.includes("microphone=(self)") && !config.includes("microphone=*"));
check("Permissions-Policy denies camera + geolocation", config.includes("camera=()") && config.includes("geolocation=()"));
check("X-Frame-Options DENY", config.includes('"DENY"'));
check("X-Content-Type-Options nosniff", config.includes('"nosniff"'));

// --- Beta / paper-only / not-advice labels ----------------------------------
const layout = read("app/layout.tsx");
check("title carries Beta", /title:.*\(Beta\)/.test(layout));
check("title carries paper-only + not investment advice", /title:.*[Pp]aper-only.*not investment advice/.test(layout));
const page = read("app/app/page.tsx");
const landing = read("app/page.tsx");
check("Beta badge in shell (sidebar/topbar/hero)", (page.match(/text-bg-warning[^>]*>Beta</g) ?? []).length >= 3);
check("honesty strip: Beta · Paper-only", page.includes("Beta · Paper-only"));
check("honesty strip: not investment advice", page.includes("not investment advice"));
check("footer: Strategy Lab (Beta)", page.includes("Strategy Lab (Beta)") && landing.includes("Strategy Lab (Beta)"));
check("landing honesty strip + stale label", landing.includes("Beta · Paper-only") && landing.includes("{DATA_STALE_LABEL}"));
check("landing CTA to /app", landing.includes('href="/app"'));

// --- 44px touch targets + 390px overflow guard ------------------------------
const css = read("app/globals.css");
check("overflow-x: clip guard on html/body", /html,\s*body\s*{[^}]*overflow-x:\s*clip/.test(css));
check("media max-width: 100% guard", /img,\s*video,\s*canvas\s*{[^}]*max-width:\s*100%/.test(css));
check("table-responsive scrolls internally", /\.table-responsive\s*{[^}]*overflow-x:\s*auto/.test(css));
check("buttons/nav/inputs/summary min-height 44px", /\.btn,\s*\.btn-sm[\s\S]*?min-height:\s*44px/.test(css));
check("btn-close min 44x44", /\.btn-close,\s*\.btn-close-sm\s*{[^}]*min-width:\s*44px[^}]*min-height:\s*44px/.test(css));
check("sortable header button min 44px", /th\.sortable > button\s*{[^}]*min-height:\s*44px/.test(css));
check("range input min-height 44px", /input\[type="range"\]\.form-range\s*{[^}]*min-height:\s*44px/.test(css));
check("checkbox label target min 44x44", /\.pf-check-target\s*{[^}]*min-width:\s*44px[^}]*min-height:\s*44px/.test(css));
check("Signals checkbox wrapped in pf-check-target label", read("components/Signals.tsx").includes('className="pf-check-target"'));

// --- UAT fix round 2026-12-22 (guest UAT items 1-8) --------------------------
// 1. Modal/dialog solid card background (was transparent: --bs-modal-bg is
//    scoped to .modal, this overlay is custom).
check("modal card solid background (body-bg)", /\.pf-modal-card\s*{[^}]*background-color:\s*var\(--bs-body-bg\)/.test(css));
check("modal card solid text colour + shadow", /\.pf-modal-card\s*{[^}]*color:\s*var\(--bs-body-color\)[^}]*box-shadow:/.test(css));
// 2 + 8. Dark mode: light scrims scoped to light theme only; stronger wash;
//    tables/mobile pills on solid theme surfaces.
check("light scrims scoped away from dark theme", (css.match(/:root:not\(\[data-bs-theme="dark"\]\)/g) ?? []).length >= 5);
check("no unscoped light scrim on section titles", !/^main div:has\(> h2\.h4\)/m.test(css));
check("photo wash >= 0.65 for heading contrast", /rgba\(248, 250, 252, 0\.(6[5-9]|[7-9]\d)\)/.test(css));
check("tables on solid theme surface", /main \.table-responsive\s*{[^}]*background:\s*var\(--bs-body-bg\)/.test(css));
check("mobile nav pills theme surface (not hard white)", /div\[role="navigation"\]\s*{[^}]*background:\s*var\(--bs-body-bg\)/.test(css));
// 3. Honest stale labelling: no today/latest-refresh claims in UI copy.
// "today's signals" survives only as a Genie keyword (user phrasing), never
// as UI/answer copy.
const srcNoKeywords = src.split("\n").filter((l) => !l.includes("keywords:")).join("\n");
for (const banned of ["Today's signals", "New today", "latest refresh", "Daily refresh 06:30", "What the rules say now", "free today"]) {
  check(`no misleading freshness claim: ${banned}`, !srcNoKeywords.includes(banned));
}
check("stale sample label defined", src.includes("stale, not live, no daily refresh"));
check("honesty strip carries stale label", page.includes("{DATA_STALE_LABEL}"));
check("signals title dated + sample", read("components/Signals.tsx").includes("Signals (sample) — as of Nov 25, 2026"));
check("new-vs-prior-month badge", read("components/Signals.tsx").includes("New vs prior month"));
// 4. Date range reconciled to actual series (Oct 2024 start + 24 closes).
check("no Nov 2024 – Nov 2026 range claim", !src.includes("Nov 2024 – Nov 2026"));
check("series range Oct 2024 – Oct 2026 labelled", src.includes("Oct 2024 – Oct 2026"));
check("Builder month table from MONTH_LABELS", read("components/Builder.tsx").includes("MONTH_LABELS[i + 1]"));
// 5. Drawdown single source: every surface renders backtest().maxDD; the
//    computed Growth Momentum figure is -27.03% (peak Oct 2025, valley
//    Sep 2026). No hard-coded -27.29% anywhere.
check("no hard-coded -27.29% drawdown", !src.includes("27.29"));
check("Leaderboard renders bt.maxDD", read("components/Leaderboard.tsx").includes("fmtPct(bt.maxDD)"));
check("Lab renders bt.maxDD + single-source note", read("components/Lab.tsx").includes("same computed figure as the Leaderboard"));
check("Builder renders result.maxDD + peak/valley", read("components/Builder.tsx").includes("result.maxDD") && read("components/Builder.tsx").includes("MONTH_LABELS[result.peakMonth]"));
// 6. Flagship versions exact; Dividend ranking basis (12-mo) shown.
check("flagship tagline exact model versions", src.includes("GPT-6.2 Astra + Claude Fable 5.2 + Gemini 4 Carbon agree"));
check("signals momentum column is ranking basis", read("components/Signals.tsx").includes("-mo momentum (ranking basis)"));
check("engine exposes mom12 (display only)", read("lib/engine.ts").includes("mom12"));
// 7. Hash deep links + Back restore.
check("hashchange listener (Back restore)", page.includes('addEventListener("hashchange"'));
check("nav anchors are hash deep links", page.includes("href={`#${n.id}`}"));
check("lab focus deep link #lab/<strategy>", page.includes("window.location.hash = `lab/${id}`"));
// 8. Canada broker caveat, no invented availability.
check("Canada broker caveat present", read("components/Learn.tsx").includes("Canada note:"));
check("Canada caveat: verify eligibility", read("components/Learn.tsx").includes("verify Canadian eligibility"));


// --- Re-UAT fix round 2026-12-22 ---------------------------------------------
check("focus trap hook (Tab cycle + restore)", src.includes("useFocusTrap") && src.includes('e.key !== "Tab"') && src.includes("opener?.focus"));
check("focus trap deps [open] only, onClose via ref (typing safe)", read("components/ui.tsx").includes("onCloseRef.current = onClose") && read("components/ui.tsx").includes("}, [open]);"));
check("modal+drawer use focus trap", (read("components/ui.tsx").match(/useFocusTrap\(open, onClose\)/g) ?? []).length === 2);
check("modal body scrolls, header/footer fixed (no GTT clip)", /\.pf-modal-card\s*{[^}]*flex-direction:\s*column[^}]*max-height:\s*calc\(100dvh/.test(css) && /\.pf-modal-card \.modal-body\s*{[^}]*overflow-y:\s*auto/.test(css));
check("dark alert/table light remapped", css.includes('[data-bs-theme="dark"] .alert-light') && css.includes('[data-bs-theme="dark"] .table-light'));
check("dark muted contrast raised", /\[data-bs-theme="dark"\] \.text-muted[\s\S]*?color:\s*#b6c2d2/.test(css));
check("no stale wording: Latest sample picks / Check triggers now", !src.includes("Latest sample picks") && !src.includes("Check triggers now"));
check("signals price single source lastClose", read("components/Signals.tsx").includes("fmtPrice(lastClose(sig.sym))") && read("lib/engine.ts").includes("const price = lastClose(s)"));
check("AMD anchor $219 sample close", read("lib/data.ts").includes("end: 219"));
check("confirm paper buy modal (no one-tap)", read("components/Signals.tsx").includes("Confirm paper buy —") && read("components/Signals.tsx").includes("setPendingBuy(sig)") && !read("components/Signals.tsx").includes("buySignal(sig)"));

// --- Genie API guard (403/415/413) + honesty scrub 2026-12-22 -----------------
const guard = read("lib/api-guard.ts");
check("api-guard: cross-site 403 (Origin + Sec-Fetch-Site)",
  guard.includes('fetchSite === "cross-site"') && guard.includes("status: 403"));
check("api-guard: JSON-only 415", guard.includes("status: 415") && guard.includes("application\\/json"));
check("api-guard: streaming body cap 413", guard.includes("status: 413") && guard.includes("total > maxBytes"));
check("api-guard: no-Origin allowed (browser always sends Origin on POST)",
  guard.includes("Requests with no origin signal at all"));
for (const [route, cap] of [["app/api/genie-live-token/route.ts", "MAX_BODY_BYTES = 1024"],
                            ["app/api/genie-tts/route.ts", "MAX_BODY_BYTES = 32 * 1024"]]) {
  const r = read(route);
  check(`${route} guarded with cap`, r.includes("readGuardedJsonBody(req, MAX_BODY_BYTES)") && r.includes(cap));
}
check("token client sends JSON body (guard-compatible)",
  read("components/Genie.tsx").includes('headers: { "Content-Type": "application/json" },\n        body: "{}",'));
check("guard behaviour tests present (403/415/413)",
  read("tests/genie.spec.ts").includes("Genie API guard: cross-site 403, non-JSON 415, oversized 413"));
// Honesty: confirm-first (confirm modal exists), free Beta (premium-flagged
// later, no billing), sample/hypothetical strategies on stale Nov 25 data,
// never live AI picks. "one-tap" survives only describing Robinhood itself
// and in a negation comment; "today's signals" only as a Genie keyword.
check("no one-tap app claim", !/one-tap (paper|trades|buy|ticket)/i.test(src));
check("confirm-first wording on landing", landing.includes("Confirm-first paper trades"));
check("no 'Free and premium' claim", !src.includes("Free and premium") && !read("package.json").includes("free and premium") && !read("README.md").includes("Free and premium"));
check("metadata: free Beta, premium-flagged later, no billing",
  layout.includes("Free Beta") && layout.includes("premium-flagged for later, no billing in this Beta"));
check("metadata: sample/hypothetical, stale Nov 25, not live AI picks",
  layout.includes("sample/hypothetical AI-model") && layout.includes("Nov 25, 2026 — not live AI picks"));
check("landing H1 qualified sample", landing.includes("Six sample AI-model strategies. One paper portfolio."));
check("landing lead qualified + not live AI picks", landing.includes("sample/hypothetical AI-model strategies") && landing.includes("not live AI picks"));
check("app lead qualified + not live AI picks", page.includes("sample/hypothetical AI-model strategies") && page.includes("not live AI picks"));
check("no unqualified 'Six AI-model strategies' headline", !src.includes("Six AI-model strategies"));
check("Beta/paper-only/not-advice/stale labels intact",
  landing.includes("Beta · Paper-only") && page.includes("not investment advice") && src.includes("stale, not live, no daily refresh"));

// --- Logic guard: scoring/backtest inputs unchanged ---------------------------
// UAT round touched lib/data.ts copy + additive mom12 display field only.
// Strategy rules, seed and store must be byte-identical in substance.
const data = read("lib/data.ts");
check("price seed unchanged", data.includes("PRICE_SEED = 17565"));
for (const rule of [
  "topN: 5, lookback: 6, stopPct: 0.12",
  "topN: 3, lookback: 6, stopPct: 0.12",
  "topN: 5, lookback: 12, stopPct: 0.12",
  "topN: 3, lookback: 3, stopPct: 0.12",
  "topN: 2, lookback: 3, stopPct: 0.10",
]) {
  check(`strategy rule unchanged: ${rule}`, data.includes(rule));
}
try {
  const changed = execSync("git diff --name-only main", { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
  console.log(`INFO  changed vs main: ${changed.join(", ") || "(none)"}`);
} catch {
  console.log("SKIP  git diff vs main unavailable (no main ref)");
}

console.log(failures === 0 ? "\nAll audit checks passed." : `\n${failures} audit check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
