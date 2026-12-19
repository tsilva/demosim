# CLAUDE.md

Guidance for Claude Code when working with this repository.

## Commands

```bash
pnpm install --frozen-lockfile # Install locked dependencies
pnpm dev --port auto           # Dev server
pnpm build                     # Production build
pnpm preview                   # Preview build
```

## Architecture

Next.js 16 App Router + React 19 + TypeScript simulator for Portugal's demographic evolution from 2026 to 2100.

### Data Layer (`data/`)

Runtime demographic data:

| File | Description |
|------|-------------|
| `population2026.ts` | INE indicator 0012905 for 31 December 2025 by sex and age 0–99 plus 100+ (11,424,031 total) |
| `europop2025Exact.json` | Generated exact annual EUROPOP2025 preset inputs and reference stocks |
| `projectionAssumptions.ts` | Typed accessors for the generated EUROPOP2025 snapshot |
| `ineUpdates.ts` | INE resident births and deaths, 2024–25 migration flows and the historical limit on annual change |
| `fertilityRates.ts` | 2024 age-specific pattern used only by custom scenarios |
| `migrationProfile.ts` | Custom-scenario migration profile |
| `economicParams.json` | Official 2025 fiscal, employment, health, GDP, and EC long-term anchors |

### Simulation Engine (`utils/simulation.ts`)

**Cohort-component method** (UN/Eurostat standard):

1. Load the revised 1 January 2026 population pyramid
2. Apply age/sex survival with the optional 2026 INE adjustment or custom improvement rates
3. Use annual EUROPOP2025 fertility profiles with the optional INE adjustment through 2033, or custom TFR
4. Allocate target-age migration with the optional INE adjustment through 2029 for the current inputs and the Central age adjustment from 2027 onward, or use a normalized custom profile
5. Track age 100+ as the same open cohort published by Eurostat
6. Validate population balance each year

Key functions:
- `generateInitialData()` - Returns the 2026 opening population
- `calculateEconomicMetrics(...)` - SS balance, healthcare, and observable age-related spending ratios
- `runSimulation(startYear, endYear, params)` - Main loop

### Economic Metrics (`calculateEconomicMetrics`)

- **SS balance**: CFP effective revenue minus effective expenditure, calibrated to 2025 execution
- **Public pensions**: Social Security + CGA, following EC reference spending shares with scenario demographic sensitivity
- **Healthcare**: Eurostat SHA 2025 totals and EC Ageing Report age/sex exposure and reference path
- **Fiscal pressure**: `(public pensions + public healthcare) / GDP`; no subjective breaking-point score
- Returned monetary outputs are inflation-adjusted constant 2025 EUR

### Components

| Component | Purpose |
|-----------|---------|
| `PyramidChart.tsx` | Population pyramid with five-year and single-age views and optional age guides |
| `TrendChart.tsx` | One selectable trend for dependency, Social Security balance or age-related spending |
| `EconomicMetrics.tsx` | SS balance, healthcare, and fiscal-pressure display |

### Types (`types.ts`)

- `SimulationParams` - Retirement age, TFR, migration, mortality improvement, workforce shifts
- `EconomicMetrics` - Workforce, SS balance, healthcare, and public spending ratios
- `SCENARIO_PRESETS` - Low, Central (internal key `medium`) and High. The INE update is enabled by default.

## Reference Values

| Metric | Value |
|--------|-------|
| Population (1 Jan 2026) | 11,424,031 |
| Median age (31 Dec 2025) | 45.8 |
| Central estimated TFR (2026) | 1.291 |
| Central assumed net migration (2026) | +76,673 |
| EUROPOP2025 baseline TFR (2026) | 1.46506 |
| EUROPOP2025 baseline net migration (2026) | +132,517 |

## Important Implementation Notes

1. **Preset assumptions**: exact annual EUROPOP2025 ASFR, age/sex migration, and effective cohort-survival inputs are stored in `europop2025Exact.json`
2. **Migration accounting** preserves signed target-age amounts and allocates national adjustments by absolute flow size. Redistribute excess departures when a cohort is depleted and preserve the requested net total whenever feasible.
3. **Age 100+ handling**: Eurostat-compatible open cohort
4. **Fiscal base**: Opening values use CFP 2025 execution and Eurostat 2025 provisional health/GDP aggregates
5. **Post-2070 economics**: EC spending shares are held at their last published value, then adjusted for scenario exposure
6. **Population validation** requires exact annual runtime balance. Run `pnpm data:validate` to replay the original EUROPOP2025 baseline and `pnpm test` to check the revised Central projection. See [the guide](docs/guide.md#data-baseline) for the distinction.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
