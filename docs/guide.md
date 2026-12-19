# Population model and local development

## Install

Use Node.js 24 and the pnpm version pinned in `package.json`.

```bash
git clone https://github.com/tsilva/demosim.git
cd demosim
corepack enable pnpm
pnpm install --frozen-lockfile
pnpm dev --port auto
```

Open the URL printed by the development server.

## Exploring the simulator

Select a scenario and play the timeline or drag it to a year. Switch the pyramid between **5 years** and **1 year**. Hover over, tap or focus a row to see population counts by sex. Use the up and down arrow keys to inspect adjacent rows. The top row includes everyone aged 100 or older.

Turn on **Guides** to see age 15, the median and the selected retirement age. A row can span the retirement boundary, including when the retirement age includes a fraction of a year. These markers describe age groups, regardless of employment or pension status.

**Central** starts with the latest INE figures included in the model. In **More settings**, clear **Use INE data and age-adjusted migration** to compare the original EUROPOP2025 assumptions on the same opening population. The choice applies to all three presets.

Choose **Custom** to unlock the controls. Each edit changes only that input across all years. For example, changing net migration preserves the annual fertility and mortality paths. Editing the retirement age sets a fixed age. After a change, the reset button in the header restores Central, Historical Portugal, the INE update and the opening year.

The **Living standards** panel compares your productivity setting with zero growth in output per worker. The monthly gap uses the same population, employment and retirement assumptions for both projections. The percentage beside it isolates demographics by holding retirement and age-specific employment rates at their 2026 levels. The line underneath shows how the selected retirement age affects that loss.

The rows compare each projection with 2026, both as a percentage and in euros per person per month. Green indicates an increase and red a decrease. The simulator divides each annual difference by 12 before rounding, so the gap can differ by €1 from the difference between the two displayed amounts. Figures use constant 2025 euros. Household income can change differently.

Choose a preset or drag **Productivity growth** to see how the projection changes. The no-growth comparison uses the same population and employment assumptions and appears only once when you select 0% growth. Switching demographic presets keeps your productivity choice. On phones, the sliders icon beside the scenarios opens **More settings**.

The amber triangle marks the **Break-even** slider setting. This is the lowest fixed annual growth rate that keeps real GDP per person at or above the 2026 level every year through the comparison date. Red marks fixed rates below that threshold and green marks rates above it. The readout shows the distance in percentage points. The EC baseline varies by year, so it has no single fixed-rate gap. If the required rate exceeds the slider range, the entire track is red. If no rate is feasible, the track is neutral.

At the 2026 opening the panel previews 2050. Move the timeline to any future year to compare that year with the Central opening level. Select any figure to see the breakdown and compare the two paths over time. The blue line shows your selected productivity path. The pink line holds output per worker at its 2025 level. The same chart also shows the old-age dependency ratio, Social Security balance, spending per worker or the share of GDP.

Open **How it adds up** to see the minimum growth rate and the breakdown of annual GDP per person in 2025 euros. The potential gain is the increase in output per person if the 2026 share of workers stays constant. The simulation changes one assumption at a time.

1. Apply the projected age mix with the Central 2026 employment rates by age and retirement fixed at 66 years 9 months. Divide the resulting loss by the potential gain to get the demographic percentage.
2. Apply any changes to workforce entry and employment rates, still holding retirement fixed.
3. Apply the selected retirement age to the projected population. The difference from step 2 isolates the retirement effect. The net percentage includes all three effects.

For example, the Central 2050 projection with historical productivity growth loses 85.8% of the potential gain to the changing age mix. Retirement at 68 years 1 month recovers 8.9 percentage points, leaving a net loss of 76.9%. An offset above 100% means the loss exceeds the productivity gain. At zero productivity growth there is no gain to divide by, so the panel shows the retirement effect in euros.

Open **Population & economy** below the chart for population changes, employment, the Social Security balance and spending on healthcare and pensions for the selected year.

| Productivity preset | Annual real growth in output per worker |
| --- | --- |
| Stagnation | 0%. The two lines coincide, so only one appears. |
| Historical Portugal (default) | 0.68% using the full 2005–2025 compound rate. |
| Break-even | The lowest slider setting that maintains the opening level of GDP per person every year through the comparison date. It updates with the timeline and scenario. |
| EC baseline | The model’s European Commission reference path, varying from 1.2% to 2%. |
| Accelerated growth | 3% every year. |

If the minimum exceeds 3% or cannot be reached, Break-even is unavailable. If an edit makes an active Break-even selection unavailable, the chart labels the fallback to 0% until the minimum is feasible again.

## Commands

```bash
pnpm install --frozen-lockfile # install locked dependencies
pnpm dev --port auto           # start the Next.js dev server
pnpm test                      # check annual balances, presets, custom inputs and fiscal anchors
pnpm data:validate             # replay Eurostat's original baseline through the engine
pnpm build                     # build production output
pnpm start --port auto         # serve the production build
pnpm preview --port auto       # alias for pnpm start
```

## Configuration and behavior

- CI uses the committed `pnpm-lock.yaml` with install scripts disabled. The release-age and dependency-source settings are in `pnpm-workspace.yaml`.
- The app requires JavaScript in the browser.
- `NEXT_PUBLIC_GA_MEASUREMENT_ID` is optional. When present, the app loads Google Analytics and tracks page views plus simulator interactions.
- Runtime data in `data/` includes the revised 2026 opening population, the INE update, the annual EUROPOP2025 snapshot and economic assumptions.
- To check every opening age and sex, download the [Portuguese INE 0012905 JSON](https://dados.gov.pt/api/1/datasets/r/acab2142-be9f-497b-9f05-dd336d290029) for 2025 and run `pnpm data:validate --ine-file path/to/0012905.json`. The table includes ages 0–99 and 100+ directly.
- Refresh the snapshot with `pnpm data:update:europop`. Check any revisions against the [published annual indicators](https://ec.europa.eu/eurostat/databrowser/view/proj_25ndbi/default/table?lang=en) before updating the independent birth totals in the validator. Refresh `data/ineUpdates.ts` separately from INE releases.
- Age `100+` is an open cohort. Every transition must balance exactly across births, deaths and net migration.
- Deployment metadata is included for Vercel as a Next.js app.

## Data Baseline

| Metric | Baseline value |
| --- | --- |
| Population (1 January 2026) | 11,424,031 |
| Median age (31 December 2025) | 45.8 |
| Estimated births and deaths (2026) | 87,669 births and 121,260 deaths |
| Implied total fertility rate (2026) | 1.291 children per woman |
| Assumed net migration (2026) | +76,673 |
| Projected population (1 January 2027) | 11,467,113 |
| Normal retirement age (2026) | 66 years, 9 months |

### How to interpret Central

[Eurostat](https://ec.europa.eu/eurostat/statistics-explained/index.php?title=Population_projections_in_the_EU) uses the baseline to describe a plausible continuation of demographic trends. It assigns no probabilities to individual paths. DemoSim applies those assumptions to [INE’s revised population](https://www.ine.pt/ine_novidades/semin/INEWS66/9/), which exceeds Eurostat’s original January 2026 projection by 553,017 residents. This local projection differs from Eurostat’s published population series.

The December 2026 update combines recent observations with [Eurostat’s longer-term assumptions](https://ec.europa.eu/eurostat/statistics-explained/index.php?title=Population_projections_in_the_EU_-_methodology).

- **Births and deaths** use the resident columns of [INE’s November bulletin, table 1](https://ine.pt/ngt_server/attachfileu.jsp?look_parentBoui=836418630&att_display=n&att_download=y). Births cover January through October and deaths cover January through November. Missing months use the same months of 2025. The model scales 2026 mortality risks for existing residents, retaining newborn survival. The original mortality paths resume in 2027.
- **Fertility** uses the rate implied by those births and the revised female population. The model scales each annual fertility profile to interpolate towards the selected EUROPOP2025 rate in 2034. Using the original 1.46506 rate immediately on the larger population would imply 99,480 births in 2026.
- **Migration** uses permanent arrivals minus departures, excluding statistical adjustments. Eurostat’s revised 2024 [arrivals](https://ec.europa.eu/eurostat/databrowser/view/migr_imm1ctz/default/table?lang=en) and [departures](https://ec.europa.eu/eurostat/databrowser/view/migr_emi1ctz/default/table?lang=en) give +206,033. [INE’s 2025 estimates](https://ine.pt/ngt_server/attachfileu.jsp?look_parentBoui=836418288&att_display=n&att_download=y) give +74,305. The model carries forward half the change once, limited to ±11,593 people, the median absolute annual change in [INE’s 2009–18 series, table 6.1.1](https://oldwww.animar-dl.pt/site/assets/files/4089/ed2019.pdf). This gives a local estimate of +62,712.

Central estimates net migration in two steps.

1. **Recent flows.** The model shifts 20 percentage points of weight from the local estimate to Eurostat each year. It starts immediately if the annual change exceeds five times the historical median in either direction. Otherwise it waits five years. The 2025 drop of 131,728 exceeds the threshold of 57,965. For 2026, Central uses 80% of the local estimate and 20% of Eurostat’s +132,517, giving **+76,673**. The local estimate drops out in 2030.
2. **Age structure.** Each January, Central subtracts the number of people aged 15–19 from the number aged 60–64 and divides by five. This approximates how many more people will reach 65 than 20 each year over the next five years. The weight on this estimate rises from zero in 2026 to 50% in 2031 in steps of ten percentage points, then stays at 50%. The remaining weight goes to the first step. The adjustment to that first estimate cannot exceed 0.5% of the 2026 population in either direction. Central rounds the final result to the nearest person.

For example, in January 2031 Central projects 763,126 people aged 60–64 and 518,399 aged 15–19. The annual difference is 48,945.4. Averaging this with Eurostat’s +34,622 gives **+41,784** net migration for 2031. The preceding four years use +78,064, +72,680, +63,505 and +51,097.

The age groups provide a forecasting signal. They do not measure job openings or actual retirement decisions. [Eurostat’s methodology](https://ec.europa.eu/eurostat/statistics-explained/index.php?title=Population_projections_in_the_EU_-_methodology) already considers declines in the working-age population. DemoSim gives its own age-based estimate part of the weight instead of adding the entire difference to Eurostat’s figures. Low and High preserve their published migration differences from Central. Editing fertility, mortality or retirement age leaves the migration path unchanged.

Each preset retains its signed migration flows by age and sex. The model distributes only the difference from the published national total, using the magnitude of each flow as its weight. This avoids magnifying offsetting flows when the total is near zero. If a cohort has too few residents for the assumed departures, the model spreads the remaining departures across the rest of the population.

The thresholds, age bands and weights are modeling choices. The age adjustment reduced average error in historical reconstructions, but the result depends on the years included, data revisions and the assumed longer-term migration path.

Low and High combine several changes, including employment. They illustrate sensitivity and carry no confidence level. Early changes continue to affect the age structure and future births.

### Economic estimates

The opening Central dashboard uses 2025 accounts and employment, including [CFP execution](https://www.cfp.pt/uploads/publicacoes_ficheiros/cfp-rel-04-2026.pdf), Eurostat health accounts and [revised GDP](https://ec.europa.eu/eurostat/databrowser/view/nama_10_gdp/default/table?lang=en) of €308.5382 billion. Later amounts use constant 2025 euros.

Real GDP per person equals output per worker multiplied by the share of residents in employment. This measures average production. Household purchasing power also depends on income distribution, taxes, transfers and individual costs. Historical Portugal uses [Eurostat’s real labour productivity per person employed](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10_lp_ulc?geo=PT&na_item=RLPR_PER&unit=I15&sinceTimePeriod=2005&lang=en). The index rose from 92.519 in 2005 to 105.990 in 2025 (provisional). The model compounds `(105.990 / 92.519) ^ (1 / 20) - 1` each year. Only the displayed percentage is rounded. The projection assumes that pace continues unchanged.

The EC baseline interpolates the annual growth assumptions in `data/economicParams.json`. The slider sets a fixed 0% to 3% per year. Growth affects the fiscal calculations too. The model scales both spending and revenue with productivity, so changing growth alone leaves spending as a share of GDP unchanged.

The benchmark is 2025 GDP divided by the revised opening population of 11,424,031, about €27,008 per resident. For each future year `y`, let `F` be that year's GDP per person at zero growth. The fixed annual rate needed in that year is `(benchmark / F) ^ (1 / (y - 2025)) - 1`. The accounts start in 2025, so the first future estimate in 2027 includes two annual increments. The simulator takes the maximum of zero and all required rates from 2027 through the target year, rounded up to the nearest 0.01 percentage point for the slider. An earlier dip can set the minimum. Employment assumptions in Low, High and Custom can affect this calculation immediately. With no workers or no residents, the simulator reports no feasible rate.

The retirement age is set by law through [2027](https://diariodarepublica.pt/dr/detalhe/portaria/476-2025-992879815). The model holds the [provisional 2028 estimate of 67](https://www.rtp.pt/noticias/economia/idade-da-reforma-deve-subir-para-67-anos-em-2028_n1782033) through 2030, then interpolates in whole months to the EC current-policy ages for 2040–70. After 2070, the model holds the retirement age and the final EC reference spending shares constant and adjusts spending for demographic exposure. See [model validation and limitations](../PLAN.md).

## Architecture

![demosim architecture diagram](../architecture.png)

Production delivery keeps Vercel secret isolation enabled and distinguishes public configuration from private credentials; see [production delivery](production-delivery.md).
