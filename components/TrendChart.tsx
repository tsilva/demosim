import dynamic from 'next/dynamic';
import { START_YEAR, type ProductivityChoice, type YearData } from '../types';
import { comparisonYear } from '../utils/productivity';
import { Comparison, euros } from './LivingStandards';
import InfoTooltip from './InfoTooltip';
import useChartContainerReady from './useChartContainerReady';

const TrendPlot = dynamic(() => import('./TrendPlot'));

const percent = (value: number) => `${value.toFixed(1)}%`;
const gdp = {
  label: 'GDP/person',
  title: 'Real GDP per person',
  help: 'Annual output per resident in 2025 euros. This gives a rough measure of material living standards. Household income, inequality and individual living costs are outside the model. Both lines use the same population and employment.',
  value: (data: YearData) => data.economic.realGdpPerCapita,
  format: euros,
  stroke: '#0665de',
};
type Outcome = typeof gdp & { highlightAbove?: number; showZeroLine?: boolean };
const outcomes: Outcome[] = [
  gdp,
  {
    label: 'Dependency',
    title: 'Old-age dependency ratio',
    help: 'People aged 65 or older per 100 people aged 15–64. This ratio uses age 65 regardless of your retirement age setting.',
    value: (data: YearData) => data.oldAgeDependencyRatio,
    format: percent,
    stroke: '#0665de',
    highlightAbove: 55,
  },
  {
    label: 'SS balance',
    title: 'Social Security balance',
    help: 'Revenue minus expenditure in billions of constant 2025 euros. The opening balance reflects CFP’s 2025 accounts. Later balances are model estimates.',
    value: (data: YearData) => data.economic.ssBalance / 1e9,
    format: (value: number) => `€${value.toFixed(1)}B`,
    stroke: '#7041dc',
    showZeroLine: true,
  },
  {
    label: 'Per worker',
    title: 'Pensions and healthcare per worker',
    help: 'Public pensions and healthcare divided by estimated employment, in constant 2025 euros per year.',
    value: (data: YearData) => data.economic.ageRelatedSpendingPerWorker,
    format: euros,
    stroke: '#d61b66',
  },
  {
    label: '% GDP',
    title: 'Pensions and healthcare as a share of GDP',
    help: 'Spending on public pensions and public healthcare divided by modeled GDP.',
    value: (data: YearData) => data.economic.ageRelatedSpendingShareOfGdp,
    format: percent,
    stroke: '#007da5',
  },
];

interface Props {
  fullHistory?: YearData[];
  current: YearData;
  opening: YearData;
  selectedIndex: number;
  onSelect: (index: number) => void;
  growth: ProductivityChoice;
}

export default function TrendChart({
  fullHistory, current, opening, selectedIndex, onSelect, growth,
}: Props) {
  const { containerRef, isReady, dimensions } = useChartContainerReady();
  const selected = outcomes[selectedIndex];
  const showGdp = selected === gdp;
  const preview = showGdp && current.year === START_YEAR;
  const target = preview ? fullHistory?.find(row => row.year === comparisonYear(current.year)) : current;
  const value = selected.value(current);
  const zeroGrowth = showGdp && target?.assumptions.productivityGrowthRate === 0;
  const seriesName = !showGdp ? selected.label : zeroGrowth ? '0% growth'
    : growth === 'ec' ? 'EC baseline' : growth === 'historical' ? 'Historical Portugal'
    : growth === 'break-even' ? 'Break-even' : 'Selected growth';
  const highlight = selected.highlightAbove !== undefined && value > selected.highlightAbove;

  return (
    <>
      <div className="trend-header">
        <h2>
          <span className="outcome-title">{selected.title}</span>
          {showGdp ? (
            <span className="gdp-subtitle">
              {preview ? `${comparisonYear(current.year)} preview` : current.year} · Annual, 2025 euros
            </span>
          ) : <strong style={{ color: highlight ? '#be123c' : selected.stroke }}>{selected.format(value)}</strong>}
          <InfoTooltip content={selected.help} />
        </h2>
        <select className="glass outcome-select" aria-label="Outcome over time" value={selectedIndex}
          onChange={event => onSelect(Number(event.target.value))}>
          {outcomes.map((item, index) => <option key={item.label} value={index}>{item.title}</option>)}
        </select>
        <div className="segments chart-options" role="group" aria-label="Outcome over time">
          {outcomes.map((outcome, index) => (
            <button key={outcome.label} aria-pressed={selected === outcome} onClick={() => onSelect(index)}>
              {outcome.label}
            </button>
          ))}
        </div>
      </div>
      {showGdp && target && <Comparison opening={opening} target={target} growth={growth} />}
      <div ref={containerRef} className="trend-plot">
        {isReady && fullHistory && (
          <TrendPlot
            width={dimensions.width}
            height={dimensions.height}
            data={fullHistory.map(row => ({
              year: row.year,
              value: showGdp && !row.totalPopulation ? null : selected.value(row),
              noGrowth: row.totalPopulation ? row.economic.noGrowthGdpPerCapita : null,
            }))}
            currentYear={target?.year ?? current.year}
            benchmark={showGdp ? opening.economic.realGdpPerCapita : undefined}
            compareGrowth={showGdp && !zeroGrowth}
            stroke={zeroGrowth ? '#c03c65' : selected.stroke}
            showZeroLine={selected.showZeroLine}
            formatter={(value, key) => [selected.format(value), key === 'noGrowth' ? '0% growth' : seriesName]}
          />
        )}
      </div>
    </>
  );
}
