import type { CSSProperties } from 'react';
import { MAX_PRODUCTIVITY_GROWTH, START_YEAR, type ProductivityChoice, type YearData } from '../types';
import { ArrowDown, ChevronDown } from 'lucide-react';
import { breakEvenRate, productivityImpact, type GrowthTarget } from '../utils/productivity';
import { formatRetirementAge } from '../utils/ageBands';
import InfoTooltip from './InfoTooltip';

export const euros = (value: number) => `€${Math.round(value).toLocaleString('en-US')}`;
const annual = (rate: number) => `${(100 * rate).toFixed(2)}%`;
const workers = (row: YearData) => (100 * row.economic.actualWorkforce / row.totalPopulation).toFixed(1);
// Keep small changes visible on either side of break-even.
function gdpChange(netGain: number, base: number) {
  const percent = Math.abs(100 * netGain / base);
  const magnitude = percent.toFixed(percent < 0.1 ? 2 : 1);
  if (Number(magnitude) === 0) return { figure: '0.0%', direction: 0, description: 'stays about the same' };
  return {
    figure: `${netGain < 0 ? '-' : '+'}${magnitude}%`,
    direction: Math.sign(netGain),
    description: `${netGain < 0 ? 'falls' : 'rises'} ${magnitude}%`,
  };
}

const signedEuros = (value: number, decimals = 0) => value.toLocaleString('en-US', {
  style: 'currency', currency: 'EUR', maximumFractionDigits: decimals, signDisplay: 'exceptZero',
});

function monthlyEuros(annualChange: number) {
  const perMonth = annualChange / 12;
  return signedEuros(perMonth, perMonth !== 0 && Math.abs(perMonth) < 1 ? 2 : 0);
}

function gdpOutlook(annualChange: number, base: number) {
  const change = gdpChange(annualChange, base);
  const monthly = monthlyEuros(annualChange);
  return { ...change, monthly, description: `${change.description} (${monthly} per month)` };
}

type Impact = NonNullable<ReturnType<typeof productivityImpact>>;

function formatShare(share: number, detailed = false) {
  const percent = Math.abs(share) * 100;
  if (detailed) return `${percent.toFixed(1)}%`;
  if (percent > 0 && percent < 1) return '<1%';
  const label = percent.toLocaleString('en-US', { maximumFractionDigits: Math.abs(percent - 100) < 0.5 ? 1 : 0 });
  return `${label}%`;
}

function impactHeadline({ demographicShare: share, openingRetirementAge }: Impact) {
  if (share === null) {
    return { figure: '0%', caption: 'productivity growth', summary: 'Productivity growth' };
  }
  const summary = share > 1 ? 'of gains needed to offset demographics'
    : share < 0 ? 'boost to gains from demographics'
    : 'of productivity gains lost to demographics';
  return {
    figure: formatShare(share),
    summary,
    caption: `${summary} with employment rates by age unchanged and retirement held at ${formatRetirementAge(openingRetirementAge)}`,
  };
}

function retirementSummary(impact: Impact) {
  const { retirementEffect, targetRetirementAge, employmentEffect, shareOffset, demographicShare } = impact;
  const age = formatRetirementAge(targetRetirementAge);
  const monthly = monthlyEuros(retirementEffect);
  if (shareOffset === null || demographicShare === null) return `Retirement at ${age} · ${monthly}/mo per person`;
  const net = formatShare(shareOffset);
  if (employmentEffect !== 0 || shareOffset <= 0 || demographicShare <= 0) {
    return `Retirement at ${age} · ${monthly}/mo · ${net} net ${shareOffset < 0 ? 'boost' : 'loss'}`;
  }
  if (retirementEffect === 0 || formatShare(demographicShare) === net) {
    return `Retirement at ${age} · ${monthly}/mo per person`;
  }
  return `Retiring at ${age} ${retirementEffect > 0 ? 'cuts' : 'raises'} the loss to ${net}.`;
}

interface ShortcutProps {
  year: number;
  base: number;
  impact: ReturnType<typeof productivityImpact>;
  onClick: () => void;
}

function OutcomeRow({ label, change }: { label: string; change: ReturnType<typeof gdpOutlook> }) {
  return (
    <span className="outcome-row" data-direction={change.direction}>
      <span>{label}</span>
      <b>{change.figure}</b>
      <b>{change.monthly}/mo</b>
    </span>
  );
}

export function ImpactShortcut({ year, base, impact, onClick }: ShortcutProps) {
  const headline = impact && impactHeadline(impact);
  const retirement = impact && retirementSummary(impact);
  const netChange = impact && gdpOutlook(impact.netGain, base);
  const noGrowth = impact?.shareOffset == null ? null : gdpOutlook(impact.noGrowthGain, base);
  const gap = impact && (impact.monthlyGap > 0 && impact.monthlyGap < 1
    ? `€${impact.monthlyGap.toFixed(2)}`
    : euros(impact.monthlyGap));
  return (
    <button className="impact-shortcut" onClick={onClick} aria-label="Living standards"
      aria-description={netChange && headline
        ? `${START_YEAR} to ${year}. ${headline.figure} ${headline.caption}. ${retirement} GDP per person in 2025 euros ${netChange.description}.`
          + (noGrowth ? ` With no productivity growth, it ${noGrowth.description}.` : '')
          + ` The difference is ${gap} per person per month.`
        : `No residents in ${year}`}>
      <span className="impact-heading">
        Living standards
        <small>{START_YEAR} → {year}</small>
        <ArrowDown size={16} aria-hidden="true" />
      </span>
      {impact && netChange && headline ? (
        <>
          <span className="impact-figures">
            <span title="Difference in real GDP per person between the two paths, in 2025 euros. Calculated before rounding.">
              <strong>{gap}<small>/mo</small></strong>
              Real GDP gap per person
            </span>
            <span title={`${headline.figure} ${headline.caption}`}>
              <strong>{headline.figure}</strong>
              <span className="impact-caption">{headline.summary}</span>
            </span>
          </span>
          <span className="retirement-impact" title={`Compared with keeping retirement at ${formatRetirementAge(impact.openingRetirementAge)}. The net result includes any changes to employment rates and workforce entry.`}>
            {retirement}
          </span>
          <span className="outcomes">
            <OutcomeRow label={noGrowth ? 'With growth' : 'No growth'} change={netChange} />
            {noGrowth && <OutcomeRow label="No growth" change={noGrowth} />}
          </span>
        </>
      ) : 'No residents'}
    </button>
  );
}

interface ComparisonProps {
  opening: YearData;
  target: YearData;
  growth: ProductivityChoice;
}

export function Comparison({ opening, target, growth }: ComparisonProps) {
  const rate = target.assumptions.productivityGrowthRate;
  const base = opening.economic.realGdpPerCapita;
  const { realGdpPerCapita, noGrowthGdpPerCapita } = target.economic;
  const impact = productivityImpact(opening, target);
  if (!impact) return <p>No residents remain in this scenario. GDP per person is undefined.</p>;
  const { potentialGain, employmentEffect, ageMixEffect, retirementEffect, netGain, shareOffset, demographicShare } = impact;
  const openingAge = formatRetirementAge(impact.openingRetirementAge);
  const targetAge = formatRetirementAge(impact.targetRetirementAge);
  const netChange = gdpChange(netGain, base);
  const gainPercent = 100 * potentialGain / base;

  return (
    <>
      <details className="worker-share">
        <summary>
          {shareOffset === null ? (
            <>Workers per 100 residents go from <b>{workers(opening)}</b> in 2026 to <b>{workers(target)}</b> in {target.year}.</>
          ) : (
            <>
              By {target.year}, output per worker rises <b>{gainPercent.toFixed(gainPercent < 0.1 ? 2 : 1)}%</b>.
              {' '}Real GDP per person <b>{netChange.description}</b>.
            </>
          )}
          {' '}<span className="link">How it adds up <ChevronDown size={15} /></span>
        </summary>
        {potentialGain > 0 && <p>
          Employment goes from <b>{workers(opening)}</b> to <b>{workers(target)}</b> workers per 100 residents.
          {' '}With the 2026 worker share, productivity growth would add <b>{euros(potentialGain)}</b> to annual GDP per person.
        </p>}
        <p>
          With retirement fixed at <b>{openingAge}</b> and 2026 employment rates by age,
          demographics alone change annual GDP per person by <b>{signedEuros(ageMixEffect)}</b>.
          {demographicShare !== null && <> This {demographicShare < 0 ? 'adds' : 'absorbs'} <b>{formatShare(demographicShare, true)}</b> of the potential gain.</>}
          {employmentEffect !== 0 && <> Changes in workforce entry and employment rates contribute <b>{signedEuros(employmentEffect)}</b>.</>}
        </p>
        <p>
          {retirementEffect === 0 ? <>Retirement at <b>{targetAge}</b> has no additional effect.</> : (
            <>
              Moving retirement from <b>{openingAge}</b> to <b>{targetAge}</b> changes GDP per person
              by <b>{monthlyEuros(retirementEffect)}/mo</b> ({signedEuros(retirementEffect)} a year).
              {potentialGain > 0 && <> That {retirementEffect > 0 ? 'recovers' : 'costs'} <b>{(100 * Math.abs(retirementEffect) / potentialGain).toFixed(1)} percentage points</b> of the productivity gain.</>}
            </>
          )}
          {shareOffset !== null && <> The combined effect {shareOffset < 0 ? 'adds' : 'absorbs'} <b>{formatShare(shareOffset, true)}</b> of the potential gain.</>}
          {' '}The net change is <b>{signedEuros(netGain)}</b> per person per year in 2025 euros.
        </p>
        <MinimumGrowth target={target} />
      </details>
      <div className="gdp-key">
        <div className="benchmark">
          <span>2026</span>
          <strong>{euros(base)}</strong>
        </div>
        <div className="stagnant">
          <span>0% growth</span>
          <strong>{euros(noGrowthGdpPerCapita)} <small>{gdpChange(impact.noGrowthGain, base).figure}</small></strong>
        </div>
        {rate !== 0 && (
          <div className="projected">
            <span>{growth === 'ec' ? 'EC baseline' : `${annual(rate)} growth`}</span>
            <strong>{euros(realGdpPerCapita)} <small>{netChange.figure}</small></strong>
          </div>
        )}
      </div>
    </>
  );
}

interface ControlsProps {
  target: GrowthTarget;
  growth: ProductivityChoice;
  onGrowthChange: (choice: ProductivityChoice) => void;
}

const presets = [
  { label: 'Stagnation', value: 0 },
  { label: 'Historical Portugal', value: 'historical' },
  { label: 'Break-even', value: 'break-even' },
  { label: 'EC baseline', value: 'ec' },
  { label: 'Accelerated growth', value: MAX_PRODUCTIVITY_GROWTH },
] as const;

export function ProductivityControls({ target, growth, onGrowthChange }: ControlsProps) {
  const rate = target.assumptions.productivityGrowthRate;
  const label = growth === 'ec' ? `${annual(rate)} in ${target.year}` : `${annual(rate)} per year`;
  const setting = breakEvenRate(target);
  const available = setting !== null && setting <= MAX_PRODUCTIVITY_GROWTH;
  const trackStyle = {
    '--threshold': available ? setting / MAX_PRODUCTIVITY_GROWTH : undefined,
    // At either limit there are no selectable rates beyond the marker.
    '--split': setting === 0 ? '0%' : setting !== null && setting >= MAX_PRODUCTIVITY_GROWTH ? '100%' : undefined,
  } as CSSProperties;
  const preset = presets.find(item => item.value === growth);
  // Compare displayed slider steps so a matching value never says "0.00 points below".
  const gap = setting === null ? null : Math.round(rate * 10000) - Math.round(setting * 10000);
  const distance = gap === null ? 'No feasible rate'
    : !available ? 'Above slider range'
    : growth === 'ec' ? 'EC rate varies'
    : gap === 0 ? 'At break-even'
    : `${(Math.abs(gap) / 100).toFixed(2)} points ${gap > 0 ? 'above' : 'below'}`;

  return (
    <div className="growth-controls">
      <div className="setting-title">
        <span>
          <label htmlFor="growth">Productivity growth</label>
          <InfoTooltip content={`The marker shows the lowest annual growth in output per worker that keeps real GDP per person at or above its 2026 level through ${target.year}. Red means a dip in at least one year. The EC rate varies by year.`} />
        </span>
        <b>{label}</b>
      </div>
      <div className="growth-inputs">
        <select aria-label="Productivity preset" value={preset?.label ?? 'Custom'}
          onChange={event => {
            const next = presets.find(item => item.label === event.target.value);
            if (next) onGrowthChange(next.value);
          }}>
          {presets.map(item => (
            <option key={item.label} disabled={item.value === 'break-even' && !available}>{item.label}</option>
          ))}
          {!preset && <option disabled>Custom</option>}
        </select>
        <div className="growth-track" style={trackStyle}>
          <input id="growth" className="slider" type="range" min={0} step={0.01}
            max={100 * MAX_PRODUCTIVITY_GROWTH} value={100 * rate}
            aria-label="Productivity growth" aria-valuetext={label} aria-describedby="growth-threshold"
            onChange={event => onGrowthChange(Number(event.target.value) / 100)} />
          {available && <span className="growth-marker" aria-hidden="true" />}
        </div>
      </div>
      <div id="growth-threshold" className="growth-threshold">
        <span data-marked={available}>Break-even{setting !== null && <b> {annual(setting)}</b>}</span>
        <span data-below={growth !== 'ec' && gap !== null && gap < 0}>{distance}</span>
      </div>
      {!available && growth === 'break-even' && <p role="status">Break-even unavailable. Showing 0% growth.</p>}
    </div>
  );
}

function MinimumGrowth({ target }: { target: YearData }) {
  const setting = breakEvenRate(target);
  return (
    <div className="minimum-growth">
      <div>
        <b>Minimum growth through {target.year}</b>
        <InfoTooltip content="The lowest fixed annual growth in output per worker that keeps GDP per person at or above the Central 2026 level every year from 2027. Rounded up to the next 0.01 percentage point. Growth compounds from the 2025 accounts." />
      </div>
      {setting === null ? <p>No growth rate can achieve this without workers.</p> : (
        <p>
          <strong>{annual(setting)} a year</strong> keeps real GDP per person at or above the 2026 level.
          {setting > MAX_PRODUCTIVITY_GROWTH && ' Above the slider range.'}
        </p>
      )}
    </div>
  );
}
