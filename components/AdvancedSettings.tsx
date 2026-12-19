import { SCENARIO_PRESETS, START_YEAR, type SimulationParams, type ScenarioType, type YearData } from '../types';
import InfoTooltip from './InfoTooltip';

interface Props {
  params: SimulationParams;
  data: YearData;
  scenario: ScenarioType;
  onIneChange: (enabled: boolean) => void;
  onChange: <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => void;
}

interface SettingProps {
  name: string;
  help: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step?: number;
  change: (value: number) => void;
}

function Setting({ name, help, value, display, min, max, step = 1, change }: SettingProps) {
  return (
    <div>
      <div className="setting-title">
        <span>{name} <InfoTooltip content={help} /></span>
        <b>{display}</b>
      </div>
      <input type="range" aria-label={name} aria-valuetext={display} value={value}
        min={min} max={max} step={step} onChange={event => change(Number(event.target.value))} />
    </div>
  );
}

export default function AdvancedSettings({ params, data, scenario, onIneChange, onChange }: Props) {
  const profile = params.projectionProfile;
  const { netMigration: migration, fertilityRate: fertility } = data.assumptions;
  const mortalityPath = params.useIneUpdates && data.year === START_YEAR ? 'INE estimate' : 'EUROPOP';
  const signed = (n: number) => n.toLocaleString('en-US', { signDisplay: 'exceptZero', maximumFractionDigits: 0 });

  return (
    <div className="advanced glass">
      {scenario === 'custom' ? (
        <p>Each edit changes only that input across all years. Other assumptions keep their annual paths.</p>
      ) : (
        <>
          <p>{SCENARIO_PRESETS[scenario].description} Select Custom to edit these assumptions.</p>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={params.useIneUpdates}
              onChange={event => onIneChange(event.target.checked)} />
            Use INE data and age-adjusted migration
          </label>
          <p>{params.useIneUpdates
            ? 'Uses INE’s December 2026 update. From 2027, projected age groups also inform net migration.'
            : 'Original EUROPOP2025 assumptions applied to INE’s revised opening population.'}</p>
        </>
      )}
      <p>{params.retirementAgePath
        ? `Retirement age for ${data.year} is ${data.year <= 2027 ? 'set by law' : 'a projection under current policy'}. Editing sets a fixed age.`
        : 'Retirement age is fixed for all projected years.'}</p>
      <fieldset disabled={scenario !== 'custom'}>
        <Setting name="Fertility rate" min={0.8} max={2.5} step={0.01}
          help="Average children per woman. Replacement is about 2.1 without migration."
          value={fertility} display={fertility.toFixed(2)} change={value => onChange('fertilityRate', value)} />
        <Setting name="Annual net migration" min={-10000} max={180000}
          help="Immigrants minus emigrants during the selected year. This affects the following January’s population. Editing fixes the value across years."
          value={migration} display={signed(migration)} change={value => onChange('netMigration', value)} />
        <Setting name="Mortality improvement" min={0} max={2} step={0.1}
          help="Annual reduction in death rates. Presets follow age- and sex-specific annual paths."
          value={params.mortalityImprovement.male * 100}
          display={profile?.mortality ? mortalityPath : `${(params.mortalityImprovement.male * 100).toFixed(1)}%`}
          change={value => onChange('mortalityImprovement', { male: value / 100, female: value / 100 * 0.8 })} />
        <Setting name="Workforce entry shift" min={-3} max={5}
          help="Positive values mean later entry into the workforce and fewer working years."
          value={params.workforceEntryAgeShift} display={signed(params.workforceEntryAgeShift) + 'y'}
          change={value => onChange('workforceEntryAgeShift', value)} />
        <Setting name="Employment level adjustment" min={-10} max={15}
          help="Proportional change in age-specific employment rates. Moving right reduces employment. The displayed sign shows the effect on employment."
          value={params.employmentRateAdjustment * 100} display={signed(-params.employmentRateAdjustment * 100) + '%'}
          change={value => onChange('employmentRateAdjustment', value / 100)} />
      </fieldset>
    </div>
  );
}
