# Model Validation Notes

## Demographic engine

- The opening stock of 11,424,031 uses [INE indicator 0012905](https://dados.gov.pt/pt/datasets/687081ab8c1cd0da86632f8b) at 31 December 2025. All 202 male and female counts, including the oldest ages, come directly from the national table.
- Central uses the [December 2026 INE update and projected age groups](docs/guide.md#how-to-interpret-central) by default. Published EUROPOP2025 mortality and fertility paths resume in 2027 and 2034 respectively. Disabling the update restores all published assumptions on the revised opening stock.
- Age structure: single ages `0`–`99` and an open `100+` cohort, matching Eurostat's projection datasets.
- The reference replay calibrates fertility exposure to Eurostat’s published births at the original TFR. The INE update rescales the age-specific rates to the revised TFR through 2033.
- Central assumes +76,673 net migration in 2026. The large change in 2025 phases out the recent flow estimate by 2030. From 2027, Central blends the annual flow estimate with the difference between the numbers approaching 65 and 20. The age adjustment reaches 50% weight in 2031 and cannot exceed 0.5% of the 2026 population in either direction. The same national adjustment applies to all three presets.
- The allocator adds the national adjustment to signed target-age flows in proportion to their magnitudes. This remains defined when inflows and outflows cancel. An entirely empty profile uses the custom age and sex shares. If a cohort would go negative, remaining departures are distributed in proportion to the remaining counts. Realized net migration equals the request unless it would leave a negative national population.
- Data refresh: `pnpm data:update:europop`.

The generator checks baseline and lower-mortality cohort transitions and baseline and lower-fertility birth totals. Separately, `pnpm data:validate` starts with Eurostat’s original 2025 stock and runs the same transition code as the app through 2100. It checks all 15,150 resulting age and sex counts against the [published stocks](https://ec.europa.eu/eurostat/databrowser/view/proj_25np/default/table?lang=en) and all 75 annual birth totals against `proj_25ndbi`. The survival factors and birth calibrations come from those series, so this tests implementation consistency. It cannot establish predictive accuracy. Deaths implied by rounded stocks can differ from separately published aggregate deaths by up to 18 people in this snapshot.

`pnpm test` exercises the actual INE opening stock, near-term estimates, all presets with both settings, custom scenarios and fiscal anchors. Each January population equals the previous January population plus births and realized net migration minus deaths in the intervening year.

## Economic engine

- Workforce: Eurostat EU-LFS 2025 age-specific employment rates, calibrated to `5,275,300` employed people aged 15+.
- Social Security: CFP 2025 effective revenue, contributions, expenditure, pensions, and balance excluding ESF/FEAC.
- Public pensions: CFP 2025 Social Security + CGA aggregate; EC long-term spending-to-GDP reference path.
- Retirement ages use enacted 2026–27 values, the provisional 2028 estimate through 2030, and the EC current-policy projections for 2040–70. The model rounds the interpolated ages to whole months.
- Healthcare: Eurostat SHA 2025 provisional total and public spending; EC 2024 Ageing Report EU14 age/sex profile and Portugal reference path.
- GDP uses Eurostat’s revised 2025 provisional aggregate. The opening economic benchmark is 2025. Subsequent estimates compound productivity from 2026 through the selected year.
- Currency: constant 2025 euros.

The former subjective 0–100 sustainability score was removed. The UI now reports public pensions plus public healthcare as a directly interpretable percentage of modeled GDP.

## Known scope limits

- EUROPOP sensitivity variants are official one-factor paths. Combining lower fertility with lower migration, or lower mortality with higher migration, is useful scenario analysis but is not an official Eurostat combined projection.
- The EC fiscal reference paths end in 2070. For 2071–2100, their final spending shares are held constant before applying scenario-specific demographic exposure.
- The open group contains everyone aged 100 or over. Its members share a single survival factor per sex.
- The healthcare age profile is the EC EU14 aggregate (which includes Portugal), because a current Portugal-only single-age spending profile is not published.
- Only the opening total Social Security balance is an observed value; later balances mechanically scale its revenue and non-pension expenditure components because no official total-system path is published.
- No model can predict future policy reforms, shocks, behavioural changes, or pandemics.
