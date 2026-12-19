import type { EconomicMetrics as Metrics } from '../types';
import InfoTooltip from './InfoTooltip';

const money = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'EUR', notation: 'compact', maximumFractionDigits: 1,
});
const perWorker = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
});

export default function EconomicMetrics({ metrics }: { metrics: Metrics }) {
  return (
    <div className="metrics">
      <div>
        <h3>
          Employment
          <InfoTooltip content="Employed residents aged 15 and over, calibrated to Eurostat’s 2025 total. The ratio includes workers above retirement age in the numerator, so it can exceed 100%." />
        </h3>
        <strong>{(metrics.actualWorkforce / 1e6).toFixed(2)}M</strong>
        <p>{(metrics.laborUtilizationRate * 100).toFixed(1)}% of the population aged 15 to retirement</p>
      </div>
      <div>
        <h3>
          Social Security balance
          <InfoTooltip content="Annual revenue less spending, excluding ESF and FEAC. The opening balance uses CFP’s 2025 accounts. Later estimates depend on employment, GDP, population and productivity." />
        </h3>
        <strong className={metrics.ssBalance < 0 ? 'text-rose-700' : 'text-emerald-700'}>
          {metrics.ssBalance > 0 && '+'}{money.format(metrics.ssBalance)}
        </strong>
        <p>{perWorker.format(metrics.ssBalancePerWorker)} per worker</p>
      </div>
      <div>
        <h3>
          Public healthcare
          <InfoTooltip content="Opening costs use Eurostat’s provisional 2025 health accounts. Future spending follows the EC Ageing Report baseline, adjusted for age and sex." />
        </h3>
        <strong>{money.format(metrics.publicHealthcareCost)}</strong>
        <p>{money.format(metrics.totalHealthcareCost)} total healthcare · {perWorker.format(metrics.healthcareCostPerWorker)} per worker</p>
      </div>
      <div>
        <h3>
          Pensions and healthcare
          <InfoTooltip content="Public pensions (Social Security and CGA) plus public healthcare, relative to GDP and employment. Excludes long-term care and other age-related programmes." />
        </h3>
        <strong>{metrics.ageRelatedSpendingShareOfGdp.toFixed(1)}% of GDP</strong>
        <p>{perWorker.format(metrics.ageRelatedSpendingPerWorker)} per worker</p>
      </div>
    </div>
  );
}
