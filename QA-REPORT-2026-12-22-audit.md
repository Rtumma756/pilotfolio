# Pilotfolio — Audit Fix QA Report (2026-12-22)

Branch: `pilotfolio-audit-fix-20261222` (from `main` @ `aef17ed`)
Scope approved by Rakesh Dec 22, 10:06 a.m. EST: Preview + QA tester only,
**no promotion, no merge to main**, low Vercel burn (Fluid CPU at 75% of free
allowance). Product stance unchanged: portfolio builder, paper-only,
facilitator tool, not investment advice, Beta.

## Audit findings (code first)

- Fully client-side app with bundled sample data. **No API routes**
  (`app/api` absent), **no `fetch()`**, no mutating HTTP methods — so CSRF
  Origin/Sec-Fetch-Site guards and request body caps are **not applicable**
  (nothing mutates server-side; paper-account state is localStorage only).
  `scripts/audit-check.mjs` asserts this stays true; if an API route is ever
  added, those guards become required and the check must be extended.
- **No microphone/camera/geolocation** (no `getUserMedia`,
  `SpeechRecognition`, `MediaRecorder`), **no Web Workers**, **no `blob:`**
  URLs, **no external origins** (only `/growth-bg.jpg` + bundled assets).
  Therefore `microphone=()`/`camera=()` are denied outright and CSP needs
  only `'self'` (+ `data:` for img/font).
- Before this fix: no security headers at all, `X-Powered-By` on, no Beta
  labelling, Bootstrap `btn-sm`/`btn-close` targets below 44px, no explicit
  horizontal-overflow guard.

## Changes (zero logic/scoring/backtest diff)

- `next.config.ts` — security headers on `/:path*` (all routes incl. 404):
  CSP (`default-src 'self'`; `script-src`/`style-src` `'self' 'unsafe-inline'`
  — required by Next inline bootstrap + inline theme-init script and inline
  style props; no eval, no wildcard; `object-src 'none'`,
  `frame-ancestors 'none'`, `base-uri`/`form-action 'self'`,
  `connect-src`/`worker-src 'self'`, `upgrade-insecure-requests`),
  `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(),
  usb=(), bluetooth=(), serial=(), midi=(), display-capture=()`,
  HSTS `max-age=31536000; includeSubDomains`, COOP/CORP `same-origin`,
  `X-DNS-Prefetch-Control: off`. `poweredByHeader: false`.
- `app/layout.tsx` — title now "Portfolio Builder (Beta) — DIY Portfolio
  Management · Paper-only, not investment advice"; description leads with
  Beta + paper-only/virtual-money/no-live-orders.
- `app/page.tsx` — Beta badge in sidebar, mobile topbar and home hero
  (hero also: "Paper-only · virtual money" + "Not investment advice" badges);
  honesty strip on **every view** (phone + desktop): "Beta · Paper-only —
  virtual money only, no live orders, no broker connected. Facilitator tool,
  not investment advice." Footer: "Portfolio Builder (Beta)".
- `app/globals.css` — 390px overflow guard (`overflow-x: clip` on html/body
  so the sticky topbar still works, media `max-width: 100%`, internal table
  scrolling, `min-width: 0` containers, word-wrap) and 44px touch targets
  for `.btn`/`.btn-sm`/btn-group, `.nav-link`, form controls/selects
  (incl. `-sm`), `summary` (inline summary via `inline-flex`), `.btn-close`
  (44×44), sortable table-header buttons, range inputs, and the basket
  checkbox label target (`.pf-check-target`).
- `components/Signals.tsx` — basket checkbox wrapped in the 44px
  `.pf-check-target` label; same `checked`/`onChange`, no logic change.
- `scripts/audit-check.mjs` + `npm run audit:check` — 51 static assertions
  (headers/CSP/Permissions-Policy, labels, 44px/overflow CSS, no-API/no-fetch/
  no-mic/no-worker/no-blob/no-external-origin, engine/data/store unchanged
  vs `main`).

Untouched: `lib/engine.ts`, `lib/data.ts`, `lib/store.tsx` and every other
component — scoring, backtest, signals and paper-account logic identical.

## Verification (local, before deploy)

- `npm run audit:check` — **all 51 assertions PASS**.
- `npx tsc --noEmit` — clean.
- `npm run build` — Next.js 16.4.6 production build green; routes `/`,
  `/_not-found`, `/icon.svg` all static. (No test runner/test script exists
  in this repo; audit-check is the regression gate for this round.)
- Local production server (`next start`): `GET /` 200 with the full header
  set above and **no `X-Powered-By`**; `GET /nope` 404 carries the same CSP/
  frame/permissions headers; served HTML title carries Beta + paper-only +
  not-investment-advice, honesty strip present.

## Deploy

One Preview only: single push of `pilotfolio-audit-fix-20261222` to the
Git-linked Vercel project `pilotfolio` (branch deployment, target null).
No promotion, no alias move, no merge to `main`. Live header/label
verification (minimal GETs) is recorded in the builder handoff for this
round; the Preview URL is the branch deployment of this commit.

## Residuals / not claimed

- CSP keeps `'unsafe-inline'` for script/style (Next inline bootstrap, theme
  script, inline styles). Removing it needs nonce plumbing — out of scope for
  this zero-logic round; noted for a future hardening pass.
- No real-phone (390px device) or signed-in UAT claimed by the builder —
  overflow/touch-target evidence is CSS + static assertions; independent QA
  tester verdict on the Preview is the next step, per approval.
- Production still serves an older deployment; nothing in this round changes
  that. Promotion remains a separate approval after tester pass.
- Bundled sample data / hypothetical backtests unchanged and still labelled
  as such in-app; premium strategies remain flagged-but-free.
