<p align="center">
  <img src="./logo.png" alt="demosim" width="420" />
  <br />
  <!-- repo-tagline:start -->
  <strong>📊 Explore Portugal’s demographic and economic future through 2100 🇵🇹</strong>
  <!-- repo-tagline:end -->
</p>

<p align="center">
  <a href="https://github.com/tsilva/demosim/actions/workflows/ci.yml?query=branch%3Amain"><img src="https://img.shields.io/github/actions/workflow/status/tsilva/demosim/ci.yml?branch=main&amp;label=CI" alt="CI workflow status on main" /></a>
  <a href="https://github.com/tsilva/demosim/actions/workflows/production-delivery.yml?query=branch%3Amain"><img src="https://img.shields.io/github/actions/workflow/status/tsilva/demosim/production-delivery.yml?branch=main&amp;label=Deploy" alt="Production delivery workflow status on main" /></a>
  <a href="https://github.com/tsilva/demosim/blob/main/docs/guide.md"><img src="https://img.shields.io/badge/Node.js-24-blue" alt="Node.js 24" /></a>
  <a href="https://github.com/tsilva/demosim/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT license" /></a>
</p>

Explore how fertility, migration and retirement age affect Portugal’s population and workforce through 2100. The default **Central** scenario starts with INE’s revised population of 11,424,031 on 1 January 2026. It combines recent Portuguese data with EUROPOP2025 assumptions and uses the projected age distribution to estimate net migration.

## Compare scenarios

[Open DemoSim](https://demosim.tsilva.eu) with JavaScript enabled. Check the Central population in 2100. Select **Custom**, open **More settings** and change net migration to see how the projection changes. Each scenario shows what would happen under its assumptions. The model assigns no probabilities to outcomes.

The results depend on the assumptions you choose. Monetary values after 2026 use constant 2025 euros. The fiscal reference series ends in 2070. Later years use its final spending share, adjusted for each scenario’s demographics.

[Baseline data and assumptions](docs/guide.md#data-baseline) · [Local setup and data refresh](docs/guide.md)

## License

[MIT](LICENSE)
