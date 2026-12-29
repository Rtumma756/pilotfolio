# Strategy Lab (Pilotfolio) quality bar — the good aspects, kept

This file is the permanent record of what is good about Strategy Lab
(repo and live URL stay `pilotfolio`) and must never be lost to a new
fix. The items are grouped the way the user gave them: the facilitator
rules, the loss-limit honesty, the product surface, Genie. Every item is
covered by the regression suite in `tests/`, and no fix or update ships
unless the suite is green.
Last updated: Dec 3, 2026.

> **Reconcile amendment (Dec 22, 2026):** the Dec 22 audit fixes were merged
> onto main on branch `pilotfolio-reconcile-main-20261222` (Preview only).
> Where this file says "Today's signals", "Daily refresh 06:30" or "free
> today", the reconciled copy supersedes it: **Signals (sample) as of
> Nov 25, 2026 — stale bundled sample, not live, no daily refresh**, dates
> Oct 2024 – Oct 2026, "free in this Beta", Beta/paper-only/not-advice
> honesty strip on landing and app. See `QA-REPORT-2026-12-22-audit.md`
> (reconcile section) for conflicts, CSP/Genie adaptation and evidence.

Live: https://pilotfolio.vercel.app
Repo: `~/workspace/pilotfolio` (git remote `Rtumma756/pilotfolio`, HEAD
`6dbc32c`). Note: `~/workspace/pilotfolio-vercel` is a stale Nov 29 copy
of the same remote — do not work there.
Deploy: git push (Git-linked Vercel project).

## Landing page (front door, Dec 6, 2026)

The root URL `/` is a landing page (pattern W6 in
`~/workspace/design-templates/TEMPLATES.md`, Clario dashboard-visual hero,
Saasbright proof rhythm): sticky nav with a Launch app CTA, hero
("Six sample AI-model strategies. One paper portfolio.") with the top strategy's
real backtest equity curve, a proof band, how-it-works in 3 steps, six
short feature cards, the free note, and a closing CTA. The app itself
lives at `/app`, one click away, unchanged. Every figure on the landing
page derives from the same engine the app uses (`backtest()`,
`worstDrawdown()`, `STRATEGIES`, `DATA_AS_OF`) — no hard-coded showcase
numbers. Covered by `tests/hero.spec.ts` (4 tests), including a check
that the landing page's worst-drawdown figure matches the leaderboard.

## Standing rules (never drop)

1. **Facilitator tool, never investment advice.** Impersonal,
   pre-computed strategies only. Signals are called signals / setups /
   scores / screening results, never recommendations or advice. No
   "you should buy / sell / hold". Prominent disclaimer on every
   strategy / signal / portfolio page. (User rule, Nov 27, 2026.)
2. **Signals only, paper-only.** No broker connected, no live orders,
   no auto-execution, never holds money or places orders. The $100k
   account is virtual money in the visitor's browser (localStorage).
3. **Loss-limit honesty — the 12% stop is per trade, not a portfolio
   cap.** The stop sells one position; a rule that re-enters the next
   month can lose again. The worst-drawdown figure in the Today's
   signals honesty box must come from the shared `worstDrawdown()`
   helper in `lib/engine.ts` — never hardcode the figure, and never
   show the honesty line without the figure.
4. **Personal mode is the default, and it relaxes only tailoring.**
   Personal mode may flag "You hold this" / "On your watchlist" for
   his own use; Shared mode hides both. Personal mode never relaxes
   the execution ban (rule 2) or the advice ban (rule 1).
5. **Free today.** Six strategies: 3 free, 3 premium-flagged for a
   later freemium switch — all free today. No billing, no paywall, no
   paid APIs, no secrets in the build.
6. **Honest data labels.** All prices are bundled sample closes
   (Nov 2024 – Nov 2026), not a live feed and not real market data.
   Every backtest is labelled hypothetical. ANT (Anthropic, IPO
   Nov 19, 2026) is shown separately — never stretched into a 2-year
   backtest. Daily refresh stamp: 06:30 America/Toronto.
7. **No-look-ahead claims stay narrow and true.** Time Machine and
   walk-forward must not peek ahead (walk-forward tunes year 1, tests
   untouched year 2). Self-tuning picks the best year-2 setting, so
   year 2 is selection data there — it must never be described as
   untouched/out-of-sample; its guard is rollback when the winner
   gives up year-1 performance. (Corrected Dec 22, 2026 re-UAT.)
8. **Matter-dashboard quality benchmark (user, Dec 5, 2026).**
   The ChatGPT "Matter financial intelligence" dashboard is the bar
   for every screen, dashboard, report and transition in this app
   (see `~/workspace/docketca/DOCKETCA-MATTER-PAGE-REVIEW.md` and
   `~/workspace/docketca/DOCKETCA-FINANCIAL-INTELLIGENCE.md`):
   clean typography and hierarchy, generous spacing, restrained
   colour (one accent + muted neutrals, colour never the only
   signal), a visible value on every bar/segment, axes with units,
   every label fully legible at 390px (no truncated labels, no
   dropped chart labels, no clipped pills, no overflow), every
   figure computed live from the underlying data (never hard-coded
   showcase numbers), smooth transitions between screens and
   states. A chart that drops a label or a table that clips a pill
   fails the bar, wherever it appears.

## Proven good — with evidence

1. **Six sample AI-model strategies, leaderboard, $100k paper account.**
   Built Nov 28, 2026; live at https://pilotfolio.vercel.app.
   Leaderboard ranks all six by 2-year hypothetical backtest return
   and shows max drawdown, annualised volatility and estimated
   trading costs per strategy.
2. **Strategy Lab rename + explanations.** Renamed Dec 2, 2026
   (commit `72339c4`, live): each strategy carries a plain-language
   explanation — what it does, when it tends to work, its risks —
   plus drawdown / volatility / costs, wired to `@shared/investing`.
   UAT Dec 2, 7:44 p.m.: rebrand PASS, explanations PASS,
   drawdown/vol/costs PASS for all six (worst: Tactical Rotation
   −30.50% / 20.7% / 2.40%).
3. **Signals-box worst-drawdown figure.** UAT Dec 2 found the
   Today's signals honesty box had the line but NO worst-drawdown
   figure (partial fail). Fix DONE + LIVE Dec 2 evening (commit
   `6dbc32c`): the box now shows the figure via the shared
   `worstDrawdown()` helper; 9/9 Playwright pass. The figure now
   appears 3× in the served chunk ("peak-to-valley even though its
   stop fired").
4. **Loss-limit verification reproduces.** Nov 27, 2026 verification
   run: Growth Momentum −23.19% total / −26.87% max drawdown with
   4 stop exits. Rebuild (Nov 28) reproduces it closely: −23.56% /
   −27.03%, 4 stop exits. The Stress view explains the whipsaw cost
   in plain language.
   Correction Dec 28, 2026 (Preview): a stopped-out name still in that
   month's picks was refilled at the prior close, counting the month's
   return twice (10 of 18 default stop exits). Fixed — stopped weight
   stays in cash that month. Corrected figures: Growth Momentum
   −20.85% / −27.84%, 3 stop exits; worst drawdown across the six is
   now Growth Momentum −27.84% (was Tactical Rotation −30.50%);
   AI Infrastructure Leaders +40.74% (was +34.60%). Pinned tests and
   Lab/Builder copy updated to the corrected derived figures.
5. **Shared-engine swap changed no number.** Dec 2, 2026: the seeded
   price generator moved to `@shared/investing` v0.1.0; verified the
   swap left all six backtests, closes, signals and per-stock figures
   byte-identical before vs after.
6. **390px layout holds.** Playwright 390px sweep Dec 2, 7:54 p.m.:
   Strategy Lab PASS 4/4 (0px horizontal overflow). Genie panel
   also passes 390px with no overflow and no console errors
   (`tests/genie.spec.ts`).
7. **Genie is Talk-only and answers from real app data.**
   Added Dec 2 (commit `9f61adc`): no text input, no chips, no Type
   mode; Live voice first (Gemini), honest browser-voice fallback,
   plain notice naming the reason when no voice path works. Talk
   turns answer from the app's real data — leaderboard figures
   (e.g. AI Infrastructure Leaders +34.6%), the Growth Momentum
   stop caveat (−23.6% / −27.0%, "caps each trade, NOT the
   portfolio"), live GTT state — and every answer carries
   "Signals only — not investment advice". Talk is ephemeral: no
   transcript in any storage, before or after reload. Covered by
   9 Playwright tests in `tests/genie.spec.ts`.
8. **Paper account: basket + GTT.** Confirm-first trades, basket-order
   previews with total cost up front, GTT-style conditional orders
   with paired target/stop, historical replay, realised-vs-unrealised
   reports with a Canada-shaped account summary (TFSA / RRSP /
   non-registered). In place since the Nov 28 build.
9. **History Lab: 2-year backtests per stock.** Peak/valley
   scorecards, walk-forward decay flags, no-look-ahead Time Machine,
   self-tuning loop with overfitting rollback. In place since the
   Nov 28 build.
10. **Matter-dashboard benchmark audit, Dec 5, 2026.**
    Audit of all seven views at 390px and desktop (Playwright
    screenshots + rendered-DOM label checks) found and fixed:
    (a) equity-chart last x-axis label clipped ("Oct 20…") on
    History Lab, Paper replay, Rule builder and the leaderboard
    drawer — first/last labels now anchored to the axis ends,
    peak/valley labels clamped inside the chart, viewBox narrowed
    640→400 so axis type stays ~11px at 390px; (b) walk-forward and
    Time Machine bar values collided with their category labels
    ("-26.0%" printed on "Year 2 (baseline rule)") — bottom padding
    now grows when a bar is negative, label type 11→13px;
    (c) Stress view named "Growth Momentum" for every strategy —
    it now names the selected strategy; (d) the stated backtest
    window "Nov 2024 – Nov 2026" overstated the data by one month:
    the generator makes 24 monthly returns from the Oct 2024 start,
    so the last close is Oct 2026 (the chart itself said so) — all
    copy now reads "Nov 2024 – Oct 2026", and the Rule builder's
    month table now derives its labels from `MONTH_LABELS` instead
    of a hard-coded list; (e) leaderboard "Data" card's hard-coded
    "As of Nov 25, 2026" now uses `DATA_AS_OF`. Verified in the
    audit: the "−19.7% NVDA exit" Stress-view claim matches the
    rendered stop-events table (Dec 2025, NVDA, −19.7%). Tables on
    Leaderboard / Today's signals / Paper / History Lab scroll
    horizontally inside their cards at 390px — all content
    reachable, zero page-level overflow; that pattern is accepted,
    not a fail. Covered by 5 new benchmark tests in
    `tests/regression.spec.ts` (13 tests) + `tests/genie.spec.ts`
    (9 tests).

## Phone-test items (cannot be automated — never claim verified)

1. **Leaderboard eyeball at 390px on his phone.** Playwright 390px
   passes (item 6 above), but his own phone eyeball of the
   leaderboard is still pending.
2. **Genie real voice on his phone.** Mic capture, voice
   naturalness and latency can only be confirmed on his phone; the
   suite stubs the mic and the Live transport.

## Process rule (user, Dec 3)

New fixes must never compromise the basics. Regression test cases run
after EACH fix or any update to hold the good aspects above. The suite
is the gate: no ship without green.

## Regression suite

- `tests/genie.spec.ts` — 9 tests: Genie Talk-only panel, token
  routes, Live Talk on a mocked transport, browser-voice fallback,
  answers from real data, ephemeral Talk, 390px. Starts at `/app`.
- `tests/regression.spec.ts` — quality-bar coverage: homepage 200 +
  disclaimers, all seven views reachable, all six strategies on the
  leaderboard with drawdown/vol/costs, signals honesty box with the
  worst-drawdown figure, $100k paper account + GTT, Personal mode
  default, 390px no-overflow on Home / Leaderboard / Today's signals,
  no console errors on Home. The app entry is `/app` (the landing page
  owns `/`); the first test checks both `/` and `/app` serve 200.
- `tests/hero.spec.ts` — 4 tests: landing content (hero, proof, 3 steps,
  features, free note, closing CTA), Launch app CTA reaches `/app`,
  landing proof figures agree with the app, 390px no-overflow.

Run it (production build + Playwright, local):

```bash
npm run build
npm test
```

`npm test` is `playwright test` (see `package.json`). The suite starts
its own production server on port 3100 (`playwright.config.ts`,
`reuseExistingServer: true`) — port 3100, not the usual 3000, because
sibling products' servers on this shared VM also use 3000 and the suite
once silently ran against the wrong app. Note Dec 5, 2026: port 3100
itself is now held by another app's server on the shared VM, so the
local run used `playwright.config.audit.ts` (same tests, own server on
port 37931 — verify the served title is Strategy Lab before trusting
a run). `audit-visual.mjs` is the screenshot + label-overlap audit
used for the Dec 5 benchmark pass; re-run it after any chart change.

## Preview/production data isolation (2026-12-25, Preview only)

All user data lives in the browser (localStorage); there is no
server database. Storage keys are now namespaced by Vercel's injected
`VERCEL_ENV` (baked into the client at build time as `NEXT_PUBLIC_DATA_ENV`
via next.config; `lib/data-env.mjs`), never from client input or hostname:
production keeps the legacy keys unchanged (pilotfolio-paper-v1 / pilotfolio-theme — no migration, no
copy), Preview uses `<key>:preview`, development `<key>:development`.
A production-mode build with missing/unknown `VERCEL_ENV` fails closed:
nothing is read or written, fresh demo data shows in memory only, and a
banner says storage is disabled. Preview/Development builds show a
"separate from production" banner; production UI is unchanged. Local
`next dev`/tests count as development; a local production build must set
`VERCEL_ENV` explicitly (e.g. `VERCEL_ENV=development npm run build`).
Paper-only demo data, not investment advice. Residuals: older Preview deployments running pre-isolation code
still use the legacy keys on their own origin until superseded; browser
storage is per-origin, so this namespace is defence-in-depth, not a
server-side boundary.
