#!/usr/bin/env node
// Pilotfolio audit check (2026-12-22). Static assertions for the audit fix:
// security headers/CSP, Beta + paper-only/not-advice labels, 44px touch
// targets, 390px overflow guard, and zero logic/scoring/backtest diff.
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
for (const dir of ["app", "components", "lib"]) {
  for (const f of readdirSync(join(root, dir))) {
    if (/\.(ts|tsx|css)$/.test(f)) srcFiles.push(join(dir, f));
  }
}
const src = srcFiles.map(read).join("\n");

// No mutating surface: no API routes, no fetch, no form posts. If any of
// these appear, CSRF Origin/Sec-Fetch-Site + body-cap guards become required
// and this check must be extended before shipping.
check("no app/api routes (CSRF/body-cap N/A)", !existsSync(join(root, "app/api")));
check("no fetch() calls in source", !/\bfetch\s*\(/.test(src));
check("no mutating HTTP methods in source", !/method:\s*["'](POST|PUT|PATCH|DELETE)["']/.test(src));

// No device/worker/blob needs, so mic/camera stay denied and CSP stays 'self'.
check("no getUserMedia / SpeechRecognition / MediaRecorder", !/getUserMedia|SpeechRecognition|MediaRecorder/.test(src));
check("no Web Workers", !/new\s+Worker\s*\(/.test(src));
check("no blob: URLs / createObjectURL", !/blob:|createObjectURL/.test(src));
check("no external http(s) origins in source", !/https?:\/\//.test(src));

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
  "connect-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
]) {
  check(`CSP directive: ${d}`, config.includes(d));
}
check("CSP has no 'unsafe-eval' directive", !config.includes("'unsafe-eval'"));
check("CSP has no wildcard source", !/["']\*/.test(config));
check("Permissions-Policy denies microphone", config.includes("microphone=()"));
check("Permissions-Policy denies camera + geolocation", config.includes("camera=()") && config.includes("geolocation=()"));
check("X-Frame-Options DENY", config.includes('"DENY"'));
check("X-Content-Type-Options nosniff", config.includes('"nosniff"'));

// --- Beta / paper-only / not-advice labels ----------------------------------
const layout = read("app/layout.tsx");
check("title carries Beta", /title:.*\(Beta\)/.test(layout));
check("title carries paper-only + not investment advice", /title:.*[Pp]aper-only.*not investment advice/.test(layout));
const page = read("app/page.tsx");
check("Beta badge in shell (sidebar/topbar/hero)", (page.match(/text-bg-warning[^>]*>Beta</g) ?? []).length >= 3);
check("honesty strip: Beta · Paper-only", page.includes("Beta · Paper-only"));
check("honesty strip: not investment advice", page.includes("not investment advice"));
check("footer: Portfolio Builder (Beta)", page.includes("Portfolio Builder (Beta)"));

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

// --- Zero logic/scoring/backtest diff vs main -------------------------------
try {
  const changed = execSync("git diff --name-only main", { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
  for (const f of ["lib/engine.ts", "lib/data.ts", "lib/store.tsx"]) {
    check(`unchanged vs main: ${f}`, !changed.includes(f));
  }
  console.log(`INFO  changed vs main: ${changed.join(", ") || "(none)"}`);
} catch {
  console.log("SKIP  git diff vs main unavailable (no main ref)");
}

console.log(failures === 0 ? "\nAll audit checks passed." : `\n${failures} audit check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
