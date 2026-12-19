import {
  type AgeGroup,
  type YearData,
  type SimulationParams,
  type EconomicMetrics,
  START_YEAR as BASE_YEAR,
  END_YEAR,
  SCENARIO_PRESETS,
  MAX_PRODUCTIVITY_GROWTH,
  PORTUGAL_STATUTORY_RETIREMENT_AGE_PATH,
} from '../types.ts';

// Import real demographic data
import { populationData } from '../data/population2026.ts';
import { fertilityData } from '../data/fertilityRates.ts';
import { migrationData } from '../data/migrationProfile.ts';
import {
  getEuropopFertilityExposureCalibration,
  getEuropopFertilityRates,
  getEuropopMigrationAmounts,
  getEuropopNetMigration,
  getEuropopNewbornCoefficients,
  getEuropopTotalFertilityRate,
  getEuropopReferencePopulation,
  getEuropopSurvivalFactors,
} from '../data/projectionAssumptions.ts';
import {
  ESTIMATED_BIRTHS_2026,
  ESTIMATED_DEATHS_2026,
  FERTILITY_ANCHOR_YEAR,
  MIGRATION_ANCHOR_YEAR,
  MIGRATION_TREND_CAP,
  NET_MIGRATION_2024,
  NET_MIGRATION_2025,
} from '../data/ineUpdates.ts';
import economicParams from '../data/economicParams.json' with { type: 'json' };

const MAX_AGE = 100;
const ENTRY_SHIFT_MAX_AGE = 29;
const BASE_RETIREMENT_AGE = economicParams.socialSecurity.retirementAge2026.years +
                            economicParams.socialSecurity.retirementAge2026.months / 12;
type Sex = 'male' | 'female';

const INITIAL_POPULATION: AgeGroup[] = populationData.data.map(row => ({
  age: row.age,
  male: row.male,
  female: row.female,
  total: row.male + row.female
}));

const FERTILITY_BY_AGE = (() => {
  const rates = Array(MAX_AGE + 1).fill(0);
  for (const entry of fertilityData.asfr) {
    rates[entry.age] = entry.rate / 1000;
  }
  return rates;
})();

/**
 * Generates initial population data for Portugal on 1 January 2026.
 * Uses INE's revised 31 December 2025 resident population by age and sex.
 */
export const generateInitialData = (): AgeGroup[] => {
  return INITIAL_POPULATION.map(group => ({ ...group }));
};

const getMortalityImprovementAgeFactor = (age: number): number => {
  if (age <= 1) return 1.5;
  if (age <= 39) return 1.2;
  if (age <= 69) return 1.0;
  if (age <= 84) return 0.75;
  if (age <= 99) return 0.5;
  return 0.25;
};

const getAgeAdjustedMortalityImprovement = (age: number, baseRate: number): number => {
  const adjustedRate = baseRate * getMortalityImprovementAgeFactor(age);
  return Math.max(-0.05, Math.min(0.05, adjustedRate));
};

/**
 * Parse age group string like "20-24" or "80+" into [min, max]
 */
const parseAgeGroup = (ageGroup: string): [number, number] => {
  if (ageGroup.endsWith('+')) {
    const min = parseInt(ageGroup.slice(0, -1));
    return [min, 100];
  }
  const [min, max] = ageGroup.split('-').map(Number);
  return [min, max];
};

const buildMigrationWeights = (profile: typeof migrationData.ageProfile.male) => {
  const weights = Array(MAX_AGE + 1).fill(0);
  const totalWeight = profile.reduce((sum, group) => sum + group.weight, 0);

  for (const group of profile) {
    const [minAge, parsedMaxAge] = parseAgeGroup(group.ageGroup);
    const maxAge = group.ageGroup.endsWith('+') ? MAX_AGE : parsedMaxAge;
    const groupSize = maxAge - minAge + 1;
    const annualWeight = (group.weight / totalWeight) / groupSize;

    for (let age = minAge; age <= maxAge; age++) {
      weights[age] = annualWeight;
    }
  }

  return weights;
};

const MIGRATION_WEIGHTS = {
  male: buildMigrationWeights(migrationData.ageProfile.male),
  female: buildMigrationWeights(migrationData.ageProfile.female),
};

type MigrationAmounts = Record<Sex, readonly number[]>;

// Round cumulative shares across both sexes so individual rounding errors
// cannot change the national total.
const apportion = (total: number, weightSum: number) => {
  let cumulative = 0;
  let allocated = 0;
  return (weight: number) => {
    cumulative += weight;
    const previous = allocated;
    allocated = Math.round(cumulative * total / weightSum);
    return allocated - previous;
  };
};

// Keep the signed flows and distribute only the change in the national total.
// Opposing flows can have a net of zero even when both are substantial.
export const allocateMigration = (total: number, published?: MigrationAmounts): MigrationAmounts => {
  if (!Number.isSafeInteger(total)) throw new Error('Net migration must be a whole number.');
  const flows = published ? [...published.male, ...published.female] : [];
  const difference = total - flows.reduce((sum, value) => sum + value, 0);
  if (published && difference === 0) return published;
  const magnitude = flows.reduce((sum, value) => sum + Math.abs(value), 0);
  const adjustment = apportion(difference, magnitude || 1);
  const amounts = (sex: Sex) => {
    if (published && magnitude > 0) {
      return published[sex].map(flow => flow + adjustment(Math.abs(flow)));
    }
    // An entirely empty table has no age pattern. Use the custom shares.
    const share = sex === 'male' ? migrationData.sexRatio.ratio : 1 - migrationData.sexRatio.ratio;
    return MIGRATION_WEIGHTS[sex].map(weight => adjustment(weight * share));
  };
  return { male: amounts('male'), female: amounts('female') };
};

// Exposure at completed age x is approximated by the mean of cohorts x-1
// and x on 1 January. The published calibration accounts for timing.
const estimateBirths = (population: AgeGroup[], rates: readonly number[], calibration: number) =>
  rates.reduce((sum, rate, age) => rate === 0 ? sum : sum +
    rate * (population[age - 1].female + population[age].female) / 2, 0) * calibration;

const openingFertilityRates = getEuropopFertilityRates(BASE_YEAR, 'baseline');
const openingBirths = estimateBirths(
  INITIAL_POPULATION, openingFertilityRates,
  getEuropopFertilityExposureCalibration(BASE_YEAR, 'baseline')
);
const openingTfr = getEuropopTotalFertilityRate(BASE_YEAR, 'baseline') *
  ESTIMATED_BIRTHS_2026 / openingBirths;

const getAnnualFertilityRates = (
  year: number,
  params: SimulationParams
): readonly number[] => {
  const projection = params.projectionProfile?.fertility;
  if (projection) {
    const rates = getEuropopFertilityRates(year, projection);
    if (!params.useIneUpdates || year >= FERTILITY_ANCHOR_YEAR) return rates;

    // Hold each year's age pattern and interpolate from the updated TFR to
    // the published mid-term TFR of the selected variant.
    const target = getEuropopTotalFertilityRate(FERTILITY_ANCHOR_YEAR, projection);
    const progress = (year - BASE_YEAR) / (FERTILITY_ANCHOR_YEAR - BASE_YEAR);
    const scale = (openingTfr + (target - openingTfr) * progress) /
      getEuropopTotalFertilityRate(year, projection);
    return rates.map(rate => rate * scale);
  }

  const rates = Array(MAX_AGE + 1).fill(0);
  for (let age = 15; age <= 49; age++) {
    rates[age] = FERTILITY_BY_AGE[age];
  }
  const unscaledTotal = rates.reduce((sum, rate) => sum + rate, 0);
  if (unscaledTotal > 0) {
    const scale = params.fertilityRate / unscaledTotal;
    for (let age = 15; age <= 49; age++) {
      rates[age] *= scale;
    }
  }

  return rates;
};

const getAnnualSurvivalFactors = (
  year: number,
  sex: Sex,
  params: SimulationParams
): number[] => {
  if (params.projectionProfile?.mortality) {
    return [...getEuropopSurvivalFactors(
      year,
      params.projectionProfile.mortality,
      sex
    )];
  }

  const baseFactors = getEuropopSurvivalFactors(BASE_YEAR, 'baseline', sex);
  const baseImprovementRate = sex === 'male'
    ? params.mortalityImprovement.male
    : params.mortalityImprovement.female;
  const yearsFromBase = year - BASE_YEAR;

  return baseFactors.map((baseSurvival, sourceAge) => {
    const mortalityAge = sourceAge === 99 ? MAX_AGE : sourceAge + 1;
    const improvementRate = getAgeAdjustedMortalityImprovement(
      mortalityAge,
      baseImprovementRate
    );
    const baseDeathProbability = 1 - baseSurvival;
    const improvedDeathProbability = baseDeathProbability *
      Math.pow(1 - improvementRate, yearsFromBase);
    return Math.max(0, Math.min(1, 1 - improvedDeathProbability));
  });
};

const getAnnualNewbornCoefficients = (
  year: number,
  params: SimulationParams
): readonly [number, number] => {
  if (params.projectionProfile?.mortality) {
    return getEuropopNewbornCoefficients(
      year,
      params.projectionProfile.mortality
    );
  }

  const [baseMaleCoefficient, baseFemaleCoefficient] =
    getEuropopNewbornCoefficients(BASE_YEAR, 'baseline');
  const sexRatio = fertilityData.sexRatioAtBirth.ratio;
  const maleBirthShare = sexRatio / (1 + sexRatio);
  const femaleBirthShare = 1 - maleBirthShare;
  const yearsFromBase = year - BASE_YEAR;
  const improveCoefficient = (
    baseCoefficient: number,
    birthShare: number,
    sex: Sex
  ) => {
    const baseSurvival = baseCoefficient / birthShare;
    const baseDeathProbability = Math.max(0, 1 - baseSurvival);
    const baseImprovementRate = sex === 'male'
      ? params.mortalityImprovement.male
      : params.mortalityImprovement.female;
    const improvementRate = getAgeAdjustedMortalityImprovement(
      0,
      baseImprovementRate
    );
    const improvedDeathProbability = baseDeathProbability *
      Math.pow(1 - improvementRate, yearsFromBase);
    return birthShare * (1 - improvedDeathProbability);
  };

  return [
    improveCoefficient(baseMaleCoefficient, maleBirthShare, 'male'),
    improveCoefficient(baseFemaleCoefficient, femaleBirthShare, 'female'),
  ];
};

const EMPLOYMENT_BASE_RATE_BY_AGE = (() => {
  const rates = Array(MAX_AGE + 1).fill(0);

  for (const entry of economicParams.employment.rates) {
    const [minAge, maxAge] = parseAgeGroup(entry.ageGroup);
    for (let age = minAge; age <= Math.min(maxAge, MAX_AGE); age++) {
      rates[age] = entry.rate;
    }
  }

  return rates;
})();

type NumericKeyframe = { year: number; value: number };
type AgeWeightKeyframe = { age: number; weight: number };

const interpolateKeyframes = (
  keyframes: readonly NumericKeyframe[],
  year: number
): number => {
  if (year <= keyframes[0].year) return keyframes[0].value;
  if (year >= keyframes[keyframes.length - 1].year) {
    return keyframes[keyframes.length - 1].value;
  }

  const upperIndex = keyframes.findIndex((keyframe) => keyframe.year >= year);
  const lower = keyframes[upperIndex - 1];
  const upper = keyframes[upperIndex];
  const progress = (year - lower.year) / (upper.year - lower.year);
  return lower.value + (upper.value - lower.value) * progress;
};

// The statutory age and the simulator's controls use whole months.
const retirementAgeInYears = (path: readonly NumericKeyframe[], year: number) =>
  Math.round(interpolateKeyframes(path, year) * 12) / 12;

const buildAgeWeightCurve = (
  keyframes: readonly AgeWeightKeyframe[]
): number[] => Array.from({ length: MAX_AGE + 1 }, (_, age) => {
  if (age <= keyframes[0].age) return keyframes[0].weight;
  const upperIndex = keyframes.findIndex((keyframe) => keyframe.age >= age);
  if (upperIndex < 0) return keyframes[keyframes.length - 1].weight;
  const lower = keyframes[upperIndex - 1];
  const upper = keyframes[upperIndex];
  const progress = (age - lower.age) / (upper.age - lower.age);
  return lower.weight + (upper.weight - lower.weight) * progress;
});

const HEALTHCARE_WEIGHT_BY_AGE = {
  male: buildAgeWeightCurve(economicParams.healthcare.ageCostProfile.male),
  female: buildAgeWeightCurve(economicParams.healthcare.ageCostProfile.female),
};

const getWorkingShare = (age: number, retirementAge: number): number => {
  if (age < 15) {
    return 0;
  }

  if (age + 1 <= retirementAge) {
    return 1;
  }

  if (age >= retirementAge) {
    return 0;
  }

  return retirementAge - age;
};

const getRetiredShare = (age: number, retirementAge: number): number => {
  if (age < 15) {
    return 0;
  }

  return 1 - getWorkingShare(age, retirementAge);
};

const getLateCareerEmploymentRate = (age: number): number => {
  if (age <= 64) {
    return EMPLOYMENT_BASE_RATE_BY_AGE[Math.min(age, MAX_AGE)] || 0;
  }

  if (age <= 69) {
    return EMPLOYMENT_BASE_RATE_BY_AGE[60] || 0;
  }

  return EMPLOYMENT_BASE_RATE_BY_AGE[65] || 0;
};

const getRetireeEmploymentRate = (age: number): number => {
  if (age <= 69) {
    return EMPLOYMENT_BASE_RATE_BY_AGE[65] || 0;
  }

  return EMPLOYMENT_BASE_RATE_BY_AGE[70] || 0;
};

const getRetirementAdjustedEmploymentRate = (
  age: number,
  baseRate: number,
  retirementAge: number
): number => {
  const baseWorkingShare = getWorkingShare(age, BASE_RETIREMENT_AGE);
  const scenarioWorkingShare = getWorkingShare(age, retirementAge);
  const workingShareDelta = scenarioWorkingShare - baseWorkingShare;

  if (Math.abs(workingShareDelta) < 0.000001) {
    return baseRate;
  }

  const employmentGap = getLateCareerEmploymentRate(age) - getRetireeEmploymentRate(age);
  return Math.max(0, Math.min(1, baseRate + workingShareDelta * employmentGap));
};

const buildEmploymentRates = (
  workforceEntryAgeShift: number,
  employmentRateAdjustment: number,
  retirementAge: number = BASE_RETIREMENT_AGE
) => {
  return Array.from({ length: MAX_AGE + 1 }, (_, age) => {
    const effectiveAge = age <= ENTRY_SHIFT_MAX_AGE
      ? Math.max(15, Math.min(ENTRY_SHIFT_MAX_AGE, age - workforceEntryAgeShift))
      : age;
    const baseRate = EMPLOYMENT_BASE_RATE_BY_AGE[effectiveAge] || 0;
    const retirementAdjustedRate = getRetirementAdjustedEmploymentRate(
      age,
      baseRate,
      retirementAge
    );
    const adjustedRate = retirementAdjustedRate * (1 - employmentRateAdjustment);
    return Math.max(0, Math.min(1, adjustedRate));
  });
};

// After a swing exceeding five typical annual changes, start the five
// steps back to the published path immediately. Otherwise wait five years.
export const migrationAdjustment = (
  year: number,
  baseline: number,
  previous = NET_MIGRATION_2024,
  latest = NET_MIGRATION_2025,
  cap = MIGRATION_TREND_CAP
) => {
  const change = latest - previous;
  const local = latest + Math.max(-cap, Math.min(cap, change / 2));
  const steps = 5;
  const anchor = Math.abs(change) > steps * cap
    ? MIGRATION_ANCHOR_YEAR - steps
    : MIGRATION_ANCHOR_YEAR;
  const weight = Math.max(0, Math.min(1, (anchor - year) / steps));
  return weight * (local - baseline);
};

// Approximate how many more residents will turn 65 than 20 each year
// over the next five years. This is an age-structure signal, independent
// of the retirement and workforce controls.
const cohortMigrationLimit = INITIAL_POPULATION.reduce((sum, group) => sum + group.total, 0) * 0.005;

const calculateCentralMigration = (year: number, population: AgeGroup[]): number => {
  const published = getEuropopNetMigration(year, 'baseline');
  const base = published + migrationAdjustment(year, published);
  const cohortSize = (age: number) => population.slice(age, age + 5)
    .reduce((sum, group) => sum + group.total, 0);
  const gap = (cohortSize(60) - cohortSize(15)) / 5;
  const weight = 0.5 * Math.min(1, (year - BASE_YEAR) / 5);
  const adjustment = weight * (gap - base);
  return Math.round(base + Math.max(-cohortMigrationLimit, Math.min(cohortMigrationLimit, adjustment)));
};

// Project Central once, only as far as requested. All presets share its
// adjustment, so an edit to fertility or survival cannot change migration.
// Passing the resolved flow explicitly avoids re-entering the lookup.
const centralFlows: number[] = [];
let centralPopulation = INITIAL_POPULATION;
const getCentralMigration = (year: number): number => {
  const index = year - BASE_YEAR;
  while (centralFlows.length <= index) {
    const i = centralFlows.length;
    if (i > 0) {
      centralPopulation = advancePopulation(
        centralPopulation, BASE_YEAR + i - 1, SCENARIO_PRESETS.medium.params, undefined, centralFlows[i - 1]
      ).nextPopulation;
    }
    centralFlows.push(calculateCentralMigration(BASE_YEAR + i, centralPopulation));
  }
  return centralFlows[index];
};

const getAnnualNetMigration = (
  year: number,
  startYear: number,
  params: SimulationParams
): number => {
  const projection = params.projectionProfile?.migration;
  if (projection) {
    const published = getEuropopNetMigration(year, projection);
    if (!params.useIneUpdates || year < BASE_YEAR) return published;

    // A common shift preserves Eurostat's Low and High differences.
    return getCentralMigration(year) + published - getEuropopNetMigration(year, 'baseline');
  }

  const initialNetMigration = params.initialNetMigration ?? params.netMigration;
  const convergenceYear = params.migrationConvergenceYear ?? startYear;

  if (convergenceYear <= startYear || year >= convergenceYear) {
    return params.netMigration;
  }

  const progress = (year - startYear) / (convergenceYear - startYear);
  return initialNetMigration + (params.netMigration - initialNetMigration) * progress;
};

const getRawWorkforce = (
  population: AgeGroup[],
  employmentRates: readonly number[]
): number => population.reduce((total, group) => (
  group.age >= 15
    ? total + group.total * employmentRates[Math.min(group.age, MAX_AGE)]
    : total
), 0);

const getPensionExposure = (
  population: AgeGroup[],
  retirementAge: number
): number => population.reduce((total, group) => (
  total + group.total * getRetiredShare(group.age, retirementAge)
), 0);

const getHealthcareExposure = (population: AgeGroup[]): number =>
  population.reduce((total, group) => (
    total +
    group.male * HEALTHCARE_WEIGHT_BY_AGE.male[group.age] +
    group.female * HEALTHCARE_WEIGHT_BY_AGE.female[group.age]
  ), 0);

const getReferencePopulation = (year: number): AgeGroup[] => {
  const male = getEuropopReferencePopulation(year, 'male');
  const female = getEuropopReferencePopulation(year, 'female');
  return male.map((malePopulation, age) => ({
    age,
    male: malePopulation,
    female: female[age],
    total: malePopulation + female[age],
  }));
};

const BASE_TOTAL_POPULATION = INITIAL_POPULATION.reduce(
  (total, group) => total + group.total,
  0
);
const BASE_EMPLOYMENT_RATES = buildEmploymentRates(0, 0, BASE_RETIREMENT_AGE);
const BASE_RAW_WORKFORCE = getRawWorkforce(
  INITIAL_POPULATION,
  BASE_EMPLOYMENT_RATES
);
const WORKFORCE_CALIBRATION_FACTOR =
  economicParams.employment.officialEmployed15Plus2025 /
  BASE_RAW_WORKFORCE;
const BASE_PENSION_EXPOSURE = getPensionExposure(
  INITIAL_POPULATION,
  BASE_RETIREMENT_AGE
);
const BASE_HEALTHCARE_EXPOSURE = getHealthcareExposure(INITIAL_POPULATION);
const EUROPOP_2026_REFERENCE = getReferencePopulation(BASE_YEAR);
const BASE_PENSION_REFERENCE_RATIO =
  (
    BASE_PENSION_EXPOSURE /
    economicParams.employment.officialEmployed15Plus2025
  ) /
  (
    getPensionExposure(EUROPOP_2026_REFERENCE, BASE_RETIREMENT_AGE) /
    (getRawWorkforce(EUROPOP_2026_REFERENCE, BASE_EMPLOYMENT_RATES) *
      WORKFORCE_CALIBRATION_FACTOR)
  );
const BASE_HEALTHCARE_REFERENCE_RATIO =
  (
    BASE_HEALTHCARE_EXPOSURE /
    economicParams.employment.officialEmployed15Plus2025
  ) /
  (
    getHealthcareExposure(EUROPOP_2026_REFERENCE) /
    (getRawWorkforce(EUROPOP_2026_REFERENCE, BASE_EMPLOYMENT_RATES) *
      WORKFORCE_CALIBRATION_FACTOR)
  );

const BASE_GDP_PER_CAPITA = economicParams.productivity.gdp2025 / BASE_TOTAL_POPULATION;
const { index2005, index2025 } = economicParams.productivity.portugalRealOutputPerWorker;
const HISTORICAL_GROWTH = (index2025 / index2005) ** (1 / (2025 - 2005)) - 1;

/**
 * Calculate fiscal and healthcare metrics. The 2026 opening stock is matched
 * exactly to 2025 official aggregates; future baseline paths use the European
 * Commission's published spending-to-GDP projections. Demographic scenarios
 * vary those paths through their relative pension and healthcare exposures.
 */
const calculateEconomicMetrics = (
  population: AgeGroup[],
  retirementAge: number,
  referenceRetirementAge: number,
  year: number,
  employmentRates: ReturnType<typeof buildEmploymentRates>,
  fixedRetirementRates: readonly number[],
  productivityGrowthFactor: number
): EconomicMetrics => {
  const workforceAt = (rates: readonly number[]) =>
    Math.round(getRawWorkforce(population, rates) * WORKFORCE_CALIBRATION_FACTOR);
  const actualWorkforce = workforceAt(employmentRates);
  let workingAgePop = 0;

  for (const group of population) {
    workingAgePop += group.total * getWorkingShare(group.age, retirementAge);
  }

  workingAgePop = Math.round(workingAgePop);
  const totalPopulation = population.reduce((sum, group) => sum + group.total, 0);
  const atBaseProductivity = (workers: number) => economicParams.productivity.gdp2025 *
    (workers / economicParams.employment.officialEmployed15Plus2025);
  const noGrowthGdp = atBaseProductivity(actualWorkforce);
  const gdpProxy = noGrowthGdp * productivityGrowthFactor;
  const gdpRatio = gdpProxy / economicParams.productivity.gdp2025;
  // Keep the projected population and productivity identical in both comparisons.
  const outputAt = (rates: readonly number[]) => totalPopulation > 0
    ? atBaseProductivity(workforceAt(rates)) * productivityGrowthFactor / totalPopulation
    : 0;
  const demographicGdpPerCapita = outputAt(BASE_EMPLOYMENT_RATES);
  const fixedRetirementGdpPerCapita = fixedRetirementRates === BASE_EMPLOYMENT_RATES
    ? demographicGdpPerCapita : outputAt(fixedRetirementRates);

  const referencePopulation = getReferencePopulation(year);
  const referenceEmploymentRates = buildEmploymentRates(
    0,
    0,
    referenceRetirementAge
  );
  const referenceWorkforce =
    getRawWorkforce(referencePopulation, referenceEmploymentRates) *
    WORKFORCE_CALIBRATION_FACTOR;
  // The scenario workforce cancels between GDP and exposure per worker.
  // Cancel it before dividing so even a depleted custom cohort stays finite.
  const referenceGdp = economicParams.productivity.gdp2025 * productivityGrowthFactor *
    (referenceWorkforce / economicParams.employment.officialEmployed15Plus2025);
  const pensionReferenceRatio = getPensionExposure(population, retirementAge) /
    getPensionExposure(referencePopulation, referenceRetirementAge) / BASE_PENSION_REFERENCE_RATIO;
  const healthcareReferenceRatio = getHealthcareExposure(population) /
    getHealthcareExposure(referencePopulation) / BASE_HEALTHCARE_REFERENCE_RATIO;
  const economicYear = year === BASE_YEAR ? 2025 : year;

  const publicPensionShareOfGdp = interpolateKeyframes(
    economicParams.publicPensions.spendingShareOfGdpKeyframes,
    economicYear
  ) / 100;
  const publicPensionSpending =
    referenceGdp * publicPensionShareOfGdp * pensionReferenceRatio;

  const publicHealthcareShareOfGdp = interpolateKeyframes(
    economicParams.healthcare.publicSpendingShareOfGdpKeyframes,
    economicYear
  ) / 100;
  const publicHealthcareCost =
    referenceGdp * publicHealthcareShareOfGdp * healthcareReferenceRatio;
  const totalHealthcareCost =
    publicHealthcareCost / economicParams.healthcare.publicShare;
  const healthcareCostPerWorker = actualWorkforce > 0
    ? totalHealthcareCost / actualWorkforce
    : 0;

  const officialSS = economicParams.socialSecurity.officialExecution2025;
  const totalSSContributions = officialSS.contributions * gdpRatio;
  const otherSSRevenue =
    (officialSS.effectiveRevenue - officialSS.contributions) * gdpRatio;
  const ssPensionExpenditure =
    publicPensionSpending *
    (officialSS.pensionExpenditure /
      economicParams.socialSecurity.totalPublicPensionExpenditure2025);
  const otherSSExpenditure =
    (officialSS.effectiveExpenditure - officialSS.pensionExpenditure) *
    (totalPopulation / BASE_TOTAL_POPULATION) *
    productivityGrowthFactor;
  const ssBalance =
    totalSSContributions +
    otherSSRevenue -
    ssPensionExpenditure -
    otherSSExpenditure;
  const ssBalancePerWorker =
    actualWorkforce > 0 ? ssBalance / actualWorkforce : 0;

  const publicAgeRelatedSpending =
    publicPensionSpending + publicHealthcareCost;
  const ageRelatedSpendingPerWorker = actualWorkforce > 0
    ? publicAgeRelatedSpending / actualWorkforce
    : 0;
  const ageRelatedSpendingShareOfGdp = gdpProxy > 0
    ? (publicAgeRelatedSpending / gdpProxy) * 100
    : 0;
  const laborUtilizationRate = workingAgePop > 0 ? actualWorkforce / workingAgePop : 0;

  return {
    productivityFactor: productivityGrowthFactor,
    demographicGdpPerCapita,
    fixedRetirementGdpPerCapita,
    realGdpPerCapita: totalPopulation > 0 ? gdpProxy / totalPopulation : 0,
    noGrowthGdpPerCapita: totalPopulation > 0 ? noGrowthGdp / totalPopulation : 0,
    actualWorkforce,
    laborUtilizationRate,
    totalSSContributions,
    publicPensionSpending,
    ssBalance,
    ssBalancePerWorker,
    totalHealthcareCost,
    publicHealthcareCost,
    healthcareCostPerWorker,
    ageRelatedSpendingPerWorker,
    ageRelatedSpendingShareOfGdp,
  };
};

// Age 99 and the existing 100+ group both advance into the open cohort.
const sourceCount = (population: AgeGroup[], targetAge: number, sex: Sex) =>
  population[targetAge - 1][sex] + (targetAge === MAX_AGE ? population[MAX_AGE][sex] : 0);

// Preserve the newborn coefficients. Apply the same proportional correction
// to the remaining 2026 death risks for both sexes and both mortality paths.
const openingDeathScale = (() => {
  const [male, female] = getEuropopNewbornCoefficients(BASE_YEAR, 'baseline');
  const newbornDeaths = ESTIMATED_BIRTHS_2026 -
    Math.round(ESTIMATED_BIRTHS_2026 * male) - Math.round(ESTIMATED_BIRTHS_2026 * female);
  let expectedDeaths = 0;
  for (const sex of ['male', 'female'] as const) {
    getEuropopSurvivalFactors(BASE_YEAR, 'baseline', sex).forEach((survival, age) => {
      expectedDeaths += sourceCount(INITIAL_POPULATION, age + 1, sex) * (1 - survival);
    });
  }
  return (ESTIMATED_DEATHS_2026 - newbornDeaths) / expectedDeaths;
})();

// This same transition is used for the simulation and the independent replay
// from Eurostat's original population. The app always starts from INE.
export const advancePopulation = (
  population: AgeGroup[],
  year: number,
  params: SimulationParams,
  rates = getAnnualFertilityRates(year, params),
  requestedMigration = Math.round(getAnnualNetMigration(year, BASE_YEAR, params))
) => {
  const fertility = params.projectionProfile?.fertility;
  const calibration = fertility ? getEuropopFertilityExposureCalibration(year, fertility) : 1;
  const births = Math.round(estimateBirths(population, rates, calibration));
  const [maleCoefficient, femaleCoefficient] = getAnnualNewbornCoefficients(year, params);
  const newborns = {
    male: Math.round(births * maleCoefficient),
    female: Math.round(births * femaleCoefficient),
  };
  const projection = params.projectionProfile?.migration;
  const migration = allocateMigration(requestedMigration, projection ? {
    male: getEuropopMigrationAmounts(year, projection, 'male'),
    female: getEuropopMigrationAmounts(year, projection, 'female'),
  } : undefined);
  const survival = {
    male: getAnnualSurvivalFactors(year, 'male', params),
    female: getAnnualSurvivalFactors(year, 'female', params),
  };
  const adjustDeaths = params.useIneUpdates && params.projectionProfile?.mortality && year === BASE_YEAR;
  let deaths = births - newborns.male - newborns.female;
  let netMigration = 0;
  let cumulativeDeaths = 0;
  const project = (age: number, sex: Sex) => {
    let survivors = newborns[sex];
    if (age > 0) {
      const source = sourceCount(population, age, sex);
      const factor = survival[sex][age - 1];
      if (adjustDeaths) {
        const previous = Math.round(cumulativeDeaths);
        cumulativeDeaths += source * (1 - factor) * openingDeathScale;
        survivors = source - (Math.round(cumulativeDeaths) - previous);
      } else {
        survivors = Math.round(source * factor);
      }
      deaths += source - survivors;
    }
    const flow = Math.max(-survivors, migration[sex][age]);
    netMigration += flow;
    return survivors + flow;
  };

  const nextPopulation = population.map(({ age }) => {
    const male = project(age, 'male');
    const female = project(age, 'female');
    return { age, male, female, total: male + female };
  });
  const total = (groups: AgeGroup[]) => groups.reduce((sum, group) => sum + group.total, 0);
  const survivors = total(population) + births - deaths;
  const feasible = Math.max(requestedMigration, -survivors);
  if (netMigration > feasible) {
    // Some cohorts ran out of people. Spread the unfilled departures over
    // the remaining population, rounding across both sexes only once.
    const redistribute = apportion(netMigration - feasible, total(nextPopulation));
    for (const group of nextPopulation) {
      for (const sex of ['male', 'female'] as const) {
        const departures = redistribute(group[sex]);
        group[sex] -= departures;
        group.total -= departures;
        netMigration -= departures;
      }
    }
  }
  if (netMigration !== feasible || total(nextPopulation) !== survivors + netMigration ||
      deaths < 0 || nextPopulation.some(group => group.male < 0 || group.female < 0)) {
    throw new Error(`Invalid population balance for ${year}`);
  }
  return { nextPopulation, change: { births, deaths, netMigration } };
};

/**
 * Run demographic simulation using cohort-component method
 * This is the standard method used by UN, Eurostat, and national statistics offices
 */
export const runSimulation = (startYear: number, endYear: number, params: SimulationParams): YearData[] => {
  // Parameter validation
  if (startYear !== BASE_YEAR) {
    throw new Error(`Invalid start year: ${startYear}. This model is calibrated to start in ${BASE_YEAR}.`);
  }
  if (!Number.isInteger(endYear) || endYear < startYear || endYear > END_YEAR) {
    throw new Error(`Invalid end year: ${endYear}. Expected a year from ${startYear} to ${END_YEAR}.`);
  }
  if (![
    params.fertilityRate, params.retirementAge, params.netMigration,
    params.mortalityImprovement.male, params.mortalityImprovement.female,
    params.workforceEntryAgeShift, params.employmentRateAdjustment,
    params.initialNetMigration ?? params.netMigration,
    params.migrationConvergenceYear ?? startYear,
  ].every(Number.isFinite)) {
    throw new Error('All simulation inputs must be finite.');
  }
  const growth = params.productivityGrowthRate ?? 'historical';
  if (growth !== 'historical' && growth !== 'ec' &&
      (!Number.isFinite(growth) || growth < 0 || growth > MAX_PRODUCTIVITY_GROWTH)) {
    throw new Error('Invalid productivity growth rate. Expected an annual rate from 0% to 3%.');
  }
  if (params.fertilityRate < 0 || params.fertilityRate > 10) {
    throw new Error(`Invalid fertility rate: ${params.fertilityRate}. Must be between 0 and 10.`);
  }
  if (params.retirementAge < 50 || params.retirementAge > 80) {
    throw new Error(`Invalid retirement age: ${params.retirementAge}. Must be between 50 and 80.`);
  }
  if (Math.abs(params.netMigration) > 500000 || Math.abs(params.initialNetMigration ?? 0) > 500000) {
    throw new Error(`Invalid net migration: ${params.netMigration}. Must be between -500,000 and 500,000.`);
  }
  if (params.mortalityImprovement.male < -0.05 || params.mortalityImprovement.male > 0.05) {
    throw new Error(`Invalid male mortality improvement: ${params.mortalityImprovement.male}. Must be between -0.05 and 0.05.`);
  }
  if (params.mortalityImprovement.female < -0.05 || params.mortalityImprovement.female > 0.05) {
    throw new Error(`Invalid female mortality improvement: ${params.mortalityImprovement.female}. Must be between -0.05 and 0.05.`);
  }
  if (!Number.isInteger(params.workforceEntryAgeShift) || Math.abs(params.workforceEntryAgeShift) > 10) {
    throw new Error(
      `Invalid workforce entry shift: ${params.workforceEntryAgeShift}. ` +
      'Must be between -10 and 10 years.'
    );
  }
  if (
    params.employmentRateAdjustment < -0.5 ||
    params.employmentRateAdjustment > 0.95
  ) {
    throw new Error(
      `Invalid employment-rate adjustment: ${params.employmentRateAdjustment}. ` +
      'Must be between -0.5 and 0.95.'
    );
  }
  if (params.retirementAgePath) {
    if (
      params.retirementAgePath.length < 2 ||
      params.retirementAgePath.some(
        (keyframe, index) =>
          !Number.isInteger(keyframe.year) || !Number.isFinite(keyframe.value) ||
          keyframe.value < 50 ||
          keyframe.value > 80 ||
          (index > 0 && keyframe.year <= params.retirementAgePath![index - 1].year)
      )
    ) {
      throw new Error('Invalid retirement-age path.');
    }
  }

  let currentPop = generateInitialData();
  let changeSincePreviousYear: YearData['changeSincePreviousYear'];
  const results: YearData[] = [];
  let productivityFactor = 1;
  let minimumRate: number | null = 0;
  const fixedRetirementRates = params.workforceEntryAgeShift === 0 && params.employmentRateAdjustment === 0
    ? BASE_EMPLOYMENT_RATES
    : buildEmploymentRates(params.workforceEntryAgeShift, params.employmentRateAdjustment);

  for (let year = startYear; year <= endYear; year++) {
    const annualRetirementAge = params.retirementAgePath
      ? retirementAgeInYears(params.retirementAgePath, year)
      : params.retirementAge;
    const referenceRetirementAge = retirementAgeInYears(PORTUGAL_STATUTORY_RETIREMENT_AGE_PATH, year);
    const employmentRates = buildEmploymentRates(
      params.workforceEntryAgeShift,
      params.employmentRateAdjustment,
      annualRetirementAge
    );
    const annualFertilityRates = getAnnualFertilityRates(year, params);
    const annualTotalFertilityRate = annualFertilityRates
      .reduce((total, rate) => total + rate, 0);
    const annualNetMigration = Math.round(getAnnualNetMigration(year, startYear, params));

    // 1. Calculate Statistics for current year
    let childPop = 0;
    let workingPop = 0;
    let standardWorkingAgePop = 0;
    let standardOlderAgePop = 0;
    for (const group of currentPop) {
      if (group.age < 15) {
        childPop += group.total;
      }
      if (group.age >= 15 && group.age <= 64) {
        standardWorkingAgePop += group.total;
      }
      if (group.age >= 65) {
        standardOlderAgePop += group.total;
      }
      if (group.age >= 15) {
        workingPop += group.total * getWorkingShare(group.age, annualRetirementAge);
      }
    }
    workingPop = Math.round(workingPop);
    const totalPop = currentPop.reduce((sum, group) => sum + group.total, 0);

    // Calculate Median Age with interpolation for precision
    let cumulative = 0;
    let medianAge = 0;
    const halfPop = totalPop / 2;
    for (let i = 0; i < currentPop.length; i++) {
      const prev = cumulative;
      cumulative += currentPop[i].total;
      if (cumulative >= halfPop) {
        // Interpolate within the age group for precise median
        const fraction = currentPop[i].total > 0
          ? (halfPop - prev) / currentPop[i].total
          : 0;
        medianAge = currentPop[i].age + fraction;
        break;
      }
    }

    // 2026 displays the 2025 accounts. Later years include every annual
    // increment from 2026 through the selected year, including both ends.
    const productivityGrowthRate = growth === 'ec'
      ? interpolateKeyframes(economicParams.productivity.annualRealGrowthRateKeyframes, year)
      : growth === 'historical' ? HISTORICAL_GROWTH : growth;
    productivityFactor *= 1 + productivityGrowthRate;
    const economic = calculateEconomicMetrics(
      currentPop,
      annualRetirementAge,
      referenceRetirementAge,
      year,
      employmentRates,
      fixedRetirementRates,
      year === BASE_YEAR ? 1 : productivityFactor
    );

    // Solve output per resident at fixed productivity × (1 + r)^n >=
    // the Central opening level. Keep the highest requirement so far.
    if (year > BASE_YEAR && minimumRate !== null) {
      minimumRate = economic.noGrowthGdpPerCapita > 0
        ? Math.max(minimumRate, (BASE_GDP_PER_CAPITA / economic.noGrowthGdpPerCapita) ** (1 / (year - 2025)) - 1)
        : null;
    }

    results.push({
      year,
      population: currentPop,
      changeSincePreviousYear,
      totalPopulation: totalPop,
      workingAgePop: workingPop,
      retiredPop: totalPop - childPop - workingPop,
      childPop,
      oldAgeDependencyRatio: standardWorkingAgePop > 0 ? (standardOlderAgePop / standardWorkingAgePop) * 100 : 0,
      medianAge,
      minimumProductivityGrowthRate: year === BASE_YEAR ? null : minimumRate,
      assumptions: {
        productivityGrowthRate,
        fertilityRate: annualTotalFertilityRate,
        netMigration: annualNetMigration,
        retirementAge: annualRetirementAge,
      },
      economic
    });

    if (year === endYear) {
      break;
    }

    const transition = advancePopulation(currentPop, year, params, annualFertilityRates, annualNetMigration);
    currentPop = transition.nextPopulation;
    changeSincePreviousYear = transition.change;
  }

  return results;
};
