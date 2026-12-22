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

## Guest-UAT fix round (2026-12-22, approved 10:22 a.m. EST)

Preview only, no promotion, production untouched, one Preview deploy.
Beta / paper-only / not-investment-advice stance unchanged; no live broker
or order path; CSP/security headers intact; 44px/390px guards intact.
Zero scoring/backtest logic change: strategy rules, seed and store substance
unchanged; the only engine change is an additive display-only `mom12` field.
All six strategy totals/drawdowns/stop counts re-computed identical before
and after (Growth Momentum −23.56% / −27.03% / 4 stops).

1. **Dialogs transparent (most serious)** — root cause: Bootstrap scopes
   `--bs-modal-bg` to `.modal`; the custom overlay card is not inside
   `.modal`, so it rendered transparent and page text showed through.
   `.pf-modal-card` now has a solid `var(--bs-body-bg)` background, body text
   colour, border, radius and shadow in both themes (Trade, GTT, basket,
   reset dialogs; Cancel clearly visible).
2. **Dark mode washed headings** — the light photo scrims were unscoped, so
   near-white washes sat behind light dark-mode text (Learn & brokers).
   All scrims are now scoped `:root:not([data-bs-theme="dark"])`; dark mode
   has no photo and no scrim. Mobile pills + tables use theme surfaces.
3. **Stale data labelled as today** — removed "Today's signals", "New today",
   "Daily refresh 06:30 ET", "latest refresh closes", "free today". Now:
   "Signals (sample) — as of Nov 25, 2026", "New vs prior month", and a
   persistent honesty strip: "Bundled sample snapshot as of Nov 25, 2026 —
   stale, not live, no daily refresh". No fresh data invented.
4. **Date ranges disagreed** — actual series is an Oct 2024 start close plus
   24 monthly closes to **Oct 2026** (25 points; the "Nov 2026" month label
   is never reached). All copy reconciled to Oct 2024 – Oct 2026, matching
   charts/slider; Builder month table now derives from `MONTH_LABELS`
   (Nov 2024 – Oct 2026 return months).
5. **Drawdown mismatch** — computed source is single: `backtest(rule).maxDD`
   renders in Leaderboard, History Lab and Rule builder; Growth Momentum is
   **−27.03%** (peak Oct 2025 → valley Sep 2026) on all three. −27.29%
   appears nowhere in code (likely derived from rounded peak/valley dollars
   in UAT). Basis now labelled on each surface ("same computed figure…").
6. **Model/basis labels** — Flagship tagline now exact versions
   "GPT-6.2 Astra + Claude Fable 5.2 + Gemini 4 Carbon agree", matching the
   model list; footer no longer lists mismatched generic names. Signals
   momentum column is now the strategy's ranking basis (12-mo for Dividend
   Compounders, with 6/3-mo as labelled context); Dividend mandate text now
   matches the actual rule (all five held, ranked by 12-mo momentum).
7. **Deep links** — hash routing: `#home #leaderboard #signals #paper #lab
   #lab/<strategy-id> #builder #learn`; nav items are real anchors;
   reload/share restore the section and browser Back/Forward restore via
   `hashchange`. Invalid lab ids fall back to the Lab default.
8. **Photo contrast + Canada context** — light wash raised 0.45 → 0.70,
   scrims strengthened, tables on solid surfaces. Broker guide gains a
   Canada note (US-focused/IRA caveat, TFSA/RRSP/non-registered, FX and
   withholding differ, verify Canadian eligibility/registration/fees) —
   no broker availability invented.

### Verification (local, before the single Preview push)

- `npm run audit:check` — **91 assertions PASS** (51 prior + 40 new UAT
  assertions: modal solid bg, dark-scoped scrims, banned freshness claims,
  stale label, date range, single-source drawdown, exact model versions,
  ranking-basis column, hash routing, Canada caveat, unchanged rules/seed).
- `npx tsc --noEmit` — clean. `npm run build` — green, routes `/`,
  `/_not-found`, `/icon.svg` static. (No test runner in repo; audit-check
  is the regression gate.)
- Local production server: `GET /` 200, full CSP/security header set, no
  `X-Powered-By`; HTML carries Beta/paper-only + stale-sample strip and
  `#signals` deep link; zero "Today's signals" strings.
- Engine re-run: all six totals/maxDD/stops identical to pre-fix values.

### Residuals / not claimed

- Builder has no live browser: dialog background, dark-mode Learn, stale
  label and deep-link/Back behaviour need parent browser re-UAT on the
  Preview (steps in builder handoff). Hash routing renders Home first on
  the server, then applies the hash on mount (brief flash possible).
- CSP still keeps `'unsafe-inline'` script/style (unchanged, noted above).
- Sample data remains stale by design until a real refresh exists; labels
  now say so everywhere instead of implying freshness.
- Production untouched; promotion remains a separate approval after
  re-UAT/tester pass.

---

## Reconcile onto main — 2026-12-22 (branch `pilotfolio-reconcile-main-20261222`)

Rakesh approved (Dec 22, 12:18 p.m. EST) reconciling the audit fixes onto
current `origin/main` (`63d3f7e`, Dec 5–6: W6 landing at `/`, app at
`/app`, Genie, QUALITY-BAR/regression suites, shared-engine wiring), which
the audit branch (`3268c8c`, forked from stale `aef17ed`) lacked — audit
production had no landing and `/app` 404'd. True merge of the audit branch
into a branch from `origin/main`; Preview only, no promotion, main not
merged/pushed. Preview URL/deployment id are in the builder handoff (not
re-pushed after deploy, to avoid a second Preview build).

### Conflicts (11 files) and resolutions — both sides preserved

- `.gitignore`, `package.json`: union (`test-results/` + `tsconfig.tsbuildinfo`;
  `test` + `audit:check` scripts).
- `app/layout.tsx`: title = "Strategy Lab (Beta) — DIY Portfolio Management ·
  Paper-only, not investment advice" (main rename + audit Beta/paper labels).
- `app/globals.css`: union — main Genie + hero-animation CSS and audit
  modal-clip/dark-contrast CSS, braces closed so neither block is swallowed
  by the other's `@media`.
- `app/page.tsx` (structural): main's landing kept at `/`; the audit app-shell
  changes were ported into `app/app/page.tsx` (Beta badges, honesty strip,
  stale-sample labels, hash deep links + Back, anchor nav, footer disclosure),
  adapted to the Strategy Lab name. Landing gained the same honesty strip,
  Beta badge, stale-sample wording ("Signals (sample)", "Free in this Beta",
  Oct 2024 – Oct 2026) — no live/today/advice overclaims.
- `components/Lab|Leaderboard|Paper.tsx`, `lib/data.ts`: audit stale/date
  wording (Oct 2024 start + 24 closes to Oct 2026, snapshot Nov 25, 2026
  stale) with main's additions kept (Leaderboard cost note/volatility,
  shared-engine wiring).
- `components/Signals.tsx`, `lib/engine.ts`: import unions — audit
  `lastClose` single-source price + main `worstDrawdown`/`STRATEGIES`.
- Genie copy (`lib/genie.ts`, `components/Genie.tsx`, `lib/genie-live.ts`):
  "today's signals" → sample signals as of Nov 25, 2026 (stale) in answers,
  greetings and the Live snapshot/tool description; dates Oct 2024 – Oct
  2026; "no live model calls" corrected — none for the strategies, Genie
  voice is the only live AI call. ("today's signals" remains only as a Genie
  keyword for user phrasing.)
- Footer disclosure likewise corrected for Genie (audit text claimed no live
  model calls at all, false once Genie is present).

### CSP / Permissions-Policy adaptation for Genie (documented in next.config.ts)

Audit policy (`microphone=()`, `connect-src 'self'`, `worker-src 'self'`)
would have broken Genie Talk. Minimal, code-audited widening only:
`microphone=(self)` (camera/geolocation/payment/etc. still denied),
`connect-src 'self' wss://generativelanguage.googleapis.com` (Gemini Live
WebSocket with the short-lived token; token/TTS fetches are same-origin
`/api/genie-*`, key server-side), `worker-src 'self' blob:` (blob
AudioWorklet mic-capture module). All other audit headers unchanged,
applied to `/:path*` (landing, `/app`, Genie APIs); `X-Powered-By` off.
`scripts/audit-check.mjs` updated to assert exactly this surface (only the
two Genie API routes, client fetch only to `/api/genie-*`, only external
origin generativelanguage.googleapis.com, mic self-only).

### Verification (local)

- `npm run audit:check` — all assertions PASS.
- `npx tsc --noEmit` — clean (after `npm ci` for main's deps).
- `npm run build` — green; routes `/`, `/app`, `/api/genie-live-token`,
  `/api/genie-tts`, `/_not-found`, `/icon.svg`.
- `npm test` (Playwright, production build on :3100) — **26/26 PASS**
  (regression + hero + Genie suites; nav-role/label expectations updated for
  anchor nav + "Signals (sample)"). First run's failures were a local
  server that died between shell calls, not app failures; rerun in one
  process passed fully.
- Local headers: `/`, `/app`, `/api/genie-live-token` all 200 with full
  CSP/security set, no `X-Powered-By`; honesty strip present on `/` and `/app`.
- Engine/scoring unchanged by the reconcile: diff vs audit branch is only
  main's preserved additions (volatility/est-costs/worst-drawdown display,
  shared-engine wiring) + name/imports; strategy rules/seed asserted by
  audit-check; Growth Momentum drawdown remains the single computed
  `backtest().maxDD` (-27.03%).

### Residuals / not claimed

- Genie API routes (pre-existing on main, not introduced here) have no
  Origin/Sec-Fetch-Site guard or body cap; token mint/TTS are unauthenticated
  same-origin POSTs. Flagged for a separate fix decision — not silently
  changed in a reconcile.
- Real-phone/mic Genie voice, dialog focus trap and dark-mode visuals still
  need independent-tester + parent browser UAT on the Preview; local
  Playwright uses fake media devices.
- `'unsafe-inline'` script/style remains (Next bootstrap + inline styles).
- Production untouched; promotion and merging to main remain separate
  approvals after tester pass + parent UAT.

## Reconcile UAT fix round (2026-12-22, branch pilotfolio-reconcile-main-20261222)

Parent UAT findings fixed on the reconcile branch; Preview only, no
promotion, main untouched, one Preview deploy (single branch push).

1. **Genie API guard** — `lib/api-guard.ts` ported verbatim from
   InvestEasy and wired into both mutating routes
   (`POST /api/genie-live-token` cap 1 KB, `POST /api/genie-tts` cap
   32 KB): same-origin/CSRF (mismatched `Origin`, or
   `Sec-Fetch-Site: cross-site`/`same-site`) → 403; non-JSON
   content type → 415; oversized body (declared or streamed) → 413.
   No-Origin requests (curl/server tests) allowed, consistent with
   InvestEasy — browsers always send `Origin` on POST fetch, so the
   CSRF/quota-burn vector is closed. Token client now sends a JSON
   body (`{}`) so Talk stays guard-compatible. Key handling unchanged:
   server env only, never printed/stored/echoed. This supersedes the
   "no Origin guard" residual noted above.
2. **Honesty scrub (landing / app / metadata)** — "One-tap paper
   trades" → "Confirm-first paper trades" (confirm modal is the real
   flow; also Learn/Paper/README/QUALITY-BAR). Metadata, package
   description and README: "Free and premium" → free Beta,
   premium-flagged for later, no billing. AI-model strategies
   qualified everywhere they headline (landing H1/lead/steps/features/
   proof band, app Home lead/steps, Leaderboard sub, metadata) as
   sample/hypothetical on stale Nov 25, 2026 data, "not live AI
   picks". Remaining "one-tap" mentions describe Robinhood itself in
   the broker-fit guide, not this app; "today's signals" remains only
   as a Genie keyword for user phrasing. Beta / paper-only /
   not-investment-advice / stale labels intact and asserted.

### Verification (local, before the single Preview push)

- `npm run audit:check` — all assertions PASS, incl. new guard
  (403/415/413 wiring + caps + client JSON) and honesty-string checks.
- `npx tsc --noEmit` — clean. `npm run build` — green.
- `npm test` (Playwright, production build) — **27/27 PASS**, incl. new
  guard behaviour test (cross-site Origin 403, Sec-Fetch-Site 403,
  text/plain 415, 40 KB body 413 on both routes; no-Origin JSON passes
  the guard to the route's 503) and hero honesty assertions. First run
  hit a stale pre-fix server reused on :3100 (25 failures, all
  stale-build artefacts); killed it and reran clean in 24s.
- Preview verification (headers/labels, minimal GETs) and deployment
  id/URL are in the builder handoff, not re-pushed after deploy, to
  avoid a second Preview build.

### Residuals / not claimed

- Guard is same-origin + JSON + cap only: no auth, no rate limit
  beyond the free-tier upstream 429 mapping. A same-origin visitor can
  still mint tokens / synthesise speech within free-tier quota.
- Real-phone/mic Genie voice still needs independent-tester + parent
  browser UAT on the Preview.
- Production untouched; promotion and merging to main remain separate
  approvals after tester pass + parent UAT.

## Reconcile re-UAT fix round 2 (2026-12-22, branch pilotfolio-reconcile-main-20261222)

Parent UAT contradictions fixed; Preview only, no promotion, no main merge,
one Preview deploy (single branch push). Always-free, Beta / paper-only /
not-advice / stale-sample labels intact. Zero engine logic change — the
only `lib/engine.ts` diff is self-tuning note strings/comments; the Rule
builder reuses the existing `walkForward()` for display.

1. **No-look-ahead narrowed.** Landing History Lab card, Lab self-tuning
   panel, Genie backtest/Lab answers, README and QUALITY-BAR rule 7 now say
   plainly: Time Machine + walk-forward have no look-ahead; self-tuning
   picks the best year-2 setting, so year 2 is selection data there, not
   untouched/out-of-sample proof; rollback is the only guard. Engine
   self-tune notes corrected likewise ("best untouched year-2" removed
   everywhere).
2. **Stress view sign-aware.** Negative totals read "lost …"; positive
   totals read "ended +2.47% … but still fell … peak-to-valley" (Dividend
   Compounders +2.47%, Balanced Ensemble +0.82% — verified in tests);
   flat handled too.
3. **Stop framing.** Landing Step 2, app Home Step 2, Leaderboard
   loss-limit note, Signals honesty box, Builder stop help and Genie
   signals answer: stops are checked at the month-end close, so a loss
   can exceed the stop % when a month gaps down.
4. **Rule builder walk-forward.** Builder now shows a walk-forward check
   for the custom rule via the existing engine `walkForward()` (tune
   lookback/stop/top-N on year 1, test untouched year 2, chosen universe
   held fixed, decay note) — matching the Genie/landing claim. Defaults
   and Reset are exactly Growth Momentum's rule and show -23.56% /
   -27.03%, matching Leaderboard/Lab (tested, incl. change-then-reset).
5. **Genie consent gate.** Opening the panel no longer starts Talk: it
   shows an explicit disclosure (Live voice sends voice audio to Google
   Gemini free tier; Google may use it to improve its products;
   browser-voice fallback labelled "Browser voice — not Gemini Live" and
   may be processed by the browser/device speech service; reply text may
   go to Gemini for cloud voice) and the mic/Live session starts only on
   "I agree — start talking" — also the iOS user gesture. "Not now"
   closes; consent is re-asked every session (End returns to it).
   Talk-only preserved. The unverified "$0.84/month paid plan" claim is
   removed everywhere; free-tier details now say there is no paid plan
   in this app and nothing to buy.
6. **Broker claims scrubbed.** `lib/data.ts` BROKERS rewritten as general
   educational examples (wording as of Dec 2026, not verified live): no
   superlatives, fees, awards or "best for" (Fidelity Go 0.35%/$25k,
   Motley Fool 2026, IBKR FX 0.002%/min $2, $0-commission and
   execution-layer claims all removed), a Canada verify-availability/
   registration note on every entry, "not a recommendation" in Learn,
   landing and Genie. TFSA/RRSP/non-registered notes qualified as
   general information, not tax advice; capital-gains inclusion stated
   without a rate, with verify-current-CRA wording. Learn's
   "best-of-best/brand-style" panel replaced with generic patterns.
   ($0 commission survives only as the stated backtest cost assumption
   in the engine cost note, not as a broker claim.)
7. **Genie FAB vs basket bar.** Sticky basket bar now sits above the
   floating Genie button (`bottom: calc(5.75rem + safe-area-inset)`);
   FAB/panel use `env(safe-area-inset-*)`.

### Verification (local, before the single Preview push)

- `npm run audit:check` — **158 assertions PASS**, incl. ~50 new
  re-UAT2 checks (corrected strings present, banned claims absent).
- `npx tsc --noEmit` — clean. `npm run build` — green.
- `npm test` (Playwright, production build) — **32/32 PASS** (27 before
  + 5 new: consent gate decline/agree, Stress sign-aware, Builder
  walk-forward + defaults/reset figures, landing framing, broker
  scrub). Genie suite helper now goes through the consent tap; browser
  fallback label and no-$0.84 asserted.
- Preview verification (headers/labels, minimal GETs) and deployment
  id/URL are in the builder handoff, not re-pushed after deploy, to
  avoid a second Preview build.

### Residuals / not claimed

- Real-phone/mic Genie voice (incl. iOS gesture start after consent)
  still needs independent-tester + parent browser UAT on the Preview;
  local Playwright uses fake media/mocked Live transport.
- Broker/tax wording is general educational information as of Dec 2026,
  deliberately unverified live; users must verify with the broker/CRA.
- Production untouched; promotion and merging to main remain separate
  approvals after tester pass + parent UAT.

## Re-UAT fix round 3 (2026-12-22, branch pilotfolio-reconcile-main-20261222)

Parent re-UAT defects: (1) topN clamp, (2) Genie listening transient.
Local processing/build/test approved by Rakesh (Dec 22 10:22 a.m.;
tester locally 12:57 p.m.). No promotion, no main merge, production
untouched, one Preview max.

### Root causes (code inspection + reproduction)

1. **topN not clamped.** Engine used `slice(0, rule.topN)` and
   `targetWeight: 1 / rule.topN` raw: topN -1 holds all-but-one, 0/NaN
   hold nothing (weights Infinity/NaN), 2.7 holds 2 while weights say
   1/2.7, topN > universe displays a count that can never be held.
   Builder clamped the rule silently (`Math.min(topN, universe.length)`)
   but badge/slider/help still showed the unclamped 5 over a 2-stock
   universe; walk-forward/self-tune grid (2/3/5) could display a tuned
   "top 5" for a 1-stock universe.
2. **Listening transient.** Genie status line fell through to
   "Listening…" whenever Talk was active and not
   unsupported/mic-denied/thinking/speaking — regardless of the actual
   `listening` state: shown during Live connecting (before
   setupComplete; engine also flipped to listening on socket `onopen`),
   during browser-recognition start (set before `rec.start()`, no
   `onstart` handling) and retry/reconnect gaps, and stuck after
   retries ran out.

### Fixes

1. `lib/engine.ts`: new exported `clampTopN(topN, universeSize)` —
   integer in 1..universeSize (0 only for an empty universe; NaN/
   -Infinity → 1, +Infinity → whole universe, fractional floors).
   Applied in `backtest`, `timeMachine`, `todaysSignals` (count +
   target weight), `walkForward` grid (clamped + deduped, tuned top-N
   always holdable) and `selfTune` candidates (displayed params =
   held count). `components/Builder.tsx`: slider max =
   min(5, universe), badge/help show the effective clamped count with
   a "Capped at your N selected stocks" note, slider disabled at an
   empty universe (badge 0). Defaults/reset unchanged (Growth
   Momentum -23.56% / -27.03%).
2. `components/Genie.tsx`: explicit `starting` state — status shows
   "Listening…" only while the mic is actually live; connecting/
   starting/retry/reconnect/speak-prep show "Starting voice…";
   ended/errored/exhausted show "Not listening — tap the circle to
   try again" (manual tap resets the retry budget). Browser
   recognition sets listening only from `onstart` (or a first result,
   which proves capture); error/end/End/close clear it. Consent gate
   and Talk-only preserved; no mic before the agree tap (iOS gesture).
   `lib/genie-live.ts`: socket `onopen` stays "connecting" — listening
   only on `setupComplete`; reconnect gaps emit "connecting".

### Verification (local, before the single Preview)

- `npm run audit:check` — **161 assertions PASS** (158 + 3 round-3).
- `npx tsc --noEmit` — clean. `npm run build` — green.
- `npm test` (Playwright, production build) — **38/38 PASS**
  (32 before + 6 new in `tests/fix-round3.spec.ts`: clampTopN edge
  table 0/-1/-100/99/2.7/0.5/NaN/±Infinity/empty; engine holdings/
  picks/signals/weights at clamped counts + equivalence to the
  clamped rule; walkForward/selfTune top-N within 1- and 2-stock
  universes; Builder slider/badge/help cap incl. empty universe;
  Genie Live consent → connecting (no Listening) → setupComplete
  (Listening) → turn → End (cleared); browser voice start (no
  Listening) → onstart (Listening) → mic-denied (cleared) → End/
  reopen consent with no transient).
- Preview verification (headers/labels, minimal GETs) and deployment
  id/URL are in the builder handoff, not re-pushed after deploy, to
  avoid a second Preview build.

### Residuals / not claimed

- Real-phone/mic Genie voice (incl. iOS `onstart`/gesture behaviour
  after consent) still needs independent-tester + parent browser UAT
  on the Preview; local Playwright uses fake media/mocked Live
  transport and a controlled recognition stub.
- Production untouched; promotion and merging to main remain separate
  approvals after tester pass + parent UAT.

## Escape on Genie consent gate (2026-12-22, branch pilotfolio-reconcile-main-20261222)

Parent task: Escape while the Genie consent gate is open must close
it exactly like "Not now". Preview only, no promotion, no main
merge, production untouched, one Preview deploy.

### Root cause

The Genie panel (`components/Genie.tsx`) is a custom `<section>`
dialog with no keyboard handler at all — unlike Modal/Drawer
(`components/ui.tsx`), which get Escape + focus-return from
`useFocusTrap`. Pressing Escape on the consent gate therefore did
nothing; only "Not now" / the ✕ button closed it, and focus was
lost to `<body>` because the "Talk to Genie" opener unmounts while
the panel is open.

### Fix (commit 747731b)

- `components/Genie.tsx`: shared `declineConsent()` for "Not now"
  and Escape — closes the panel, starts no mic/Live session,
  records/grants no consent (none is stored anywhere; consent is
  re-asked every session), and returns focus to the "Talk to
  Genie" opener once it remounts (`fabRef` + restore flag).
- Escape listener is scoped to the consent gate only (panel open,
  no Talk session live, not minimized): Escape during a live Talk
  session keeps its previous no-op behaviour (End call ends it),
  and the handler stands down while a modal/drawer overlay is
  present so that surface's focus trap owns Escape (no double
  close). Talk-only Genie, Beta/paper-only/not-advice and stale
  Nov 25, 2026 labels unchanged; always free.
- `tests/genie.spec.ts`: new regression test — Escape from inside
  the gate closes it with focus on the opener, zero `getUserMedia`
  calls, zero token-route requests, no Live mock connected; reopen
  re-asks consent; Escape during a live (mocked) session does not
  end/close it; End returns to consent; a Leaderboard drawer open
  above the gate owns the first Escape (drawer closes, gate stays),
  the second Escape declines the gate with focus restored.
- `scripts/audit-check.mjs`: +2 assertions (gate-scoped Escape +
  stand-down + focus restore; regression test present).

### Verification

- `npm run audit:check` — **163 assertions PASS** (161 + 2).
- `npx tsc --noEmit` — clean. `npm run build` — green.
- `npm test` (Playwright, production build) — **39/39 PASS**
  (38 before + 1 new Escape consent test).
- One Preview deploy from the single branch push of 747731b:
  https://pilotfolio-1xbge4q8c-rtumma756.vercel.app
  (deployment `dpl_AjDDRedrx3AnjFfQ39hqRb3UQ7tb`, target null,
  READY). Minimal GETs only: `/` 200 and `/app` 200, security
  headers present (CSP, X-Frame-Options DENY, nosniff,
  Referrer-Policy, Permissions-Policy microphone=(self) with
  camera/geolocation denied, HSTS, COOP/CORP same-origin, no
  X-Powered-By), Beta / Paper-only / not-investment-advice /
  Nov 25, 2026 stale labels present on both, title carries
  "(Beta) … Paper-only, not investment advice".
- This QA update is a docs-only `[skip ci]` commit — no redeploy.

### Residuals / not claimed

- Independent-tester verdict on the Preview is still owed (parent
  task); local Playwright uses fake media/mocked Live transport.
- Real-phone/mic Genie voice unchanged and still unclaimed.
- Production untouched; promotion and merging to main remain
  separate approvals after tester pass + parent UAT.
