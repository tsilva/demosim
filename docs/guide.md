# Population model and local development

## Install

```bash
git clone https://github.com/tsilva/demosim.git
cd demosim
npm ci --ignore-scripts
npm run dev -- --port auto
```

Open the URL printed by the development server.

## Commands

```bash
npm ci --ignore-scripts        # install locked dependencies
npm run dev -- --port auto     # start the Next.js dev server
npm run build                 # build production output
npm run start -- --port auto   # serve the production build
npm run preview -- --port auto # alias for npm run start
```

## Notes

- Use Node.js 24 and npm 11.20.0, pinned in `package.json`. CI uses the committed
  `package-lock.json` with lifecycle scripts disabled; retain the existing `.npmrc` safeguards.
- The app requires JavaScript in the browser.
- `NEXT_PUBLIC_GA_MEASUREMENT_ID` is optional. When present, the app loads Google Analytics and tracks page views plus simulator interactions.
- Runtime data lives in `data/`: the revised 2026 opening population, an exact annual EUROPOP2025 snapshot, and officially calibrated economic assumptions.
- Refresh EUROPOP data with `npm run data:update:europop`. The generator rejects a snapshot unless every published cohort transition and birth total reproduces with zero rounding error.
- Age `100+` is an open cohort, matching Eurostat's published projection structure. The engine checks population balance every projected year in development.
- Deployment metadata is included for Vercel as a Next.js app.

## Data Baseline

| Metric | Baseline value |
| --- | --- |
| Population (1 January 2026) | 11,424,031 |
| Median age (31 December 2025) | 45.8 |
| Life expectancy anchor (2024) | 82.5 overall, 79.7 male, 85.2 female |
| Baseline TFR assumption (2026) | 1.465 |
| Baseline net migration assumption (2026) | +132,517 |
| Normal retirement age (2026) | 66 years, 9 months |

Preset demographic paths use exact annual EUROPOP2025 baseline and sensitivity assumptions. Presets also follow the enacted 2027 retirement age and the EC current-policy path thereafter. The 2026 fiscal opening matches CFP 2025 execution and Eurostat SHA aggregates; later monetary outputs are reported in constant 2025 EUR. EC fiscal reference paths end in 2070, so 2071–2100 retains the final published spending share and varies it with each scenario's demographic exposure.

## Architecture

![demosim architecture diagram](../architecture.png)

Production delivery keeps Vercel secret isolation enabled and distinguishes public configuration from private credentials; see [production delivery](production-delivery.md).
