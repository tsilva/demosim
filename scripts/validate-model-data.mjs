import { readFile } from 'node:fs/promises';
import economics from '../data/economicParams.json' with { type: 'json' };
import europop from '../data/europop2025Exact.json' with { type: 'json' };
import { DEFAULT_SCENARIO, SCENARIO_PRESETS } from '../types.ts';
import { advancePopulation, generateInitialData } from '../utils/simulation.ts';

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const approximatelyEqual = (actual, expected, tolerance, label) => {
  assert(
    Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected}, received ${actual}`
  );
};

// Optional independent check against INE's Portuguese JSON download.
// Ignore the overlapping five-year subtotals and non-national geographies.
if (process.argv.includes('--ine-file')) {
  const file = process.argv[process.argv.indexOf('--ine-file') + 1];
  assert(file, 'Provide the INE indicator 0012905 JSON file after --ine-file');
  const [indicator] = JSON.parse(await readFile(file, 'utf8'));
  assert(indicator.IndicadorCod === '0012905' && indicator.Dados?.['2025'], 'Expected INE 0012905 for 2025');
  const rows = indicator.Dados['2025'].filter(row =>
    row.geocod === 'PT' && /^(?:\d+ anos?|100 e mais anos)$/.test(row.dim_4_t));
  const opening = generateInitialData();
  for (const [code, field] of [['1', 'male'], ['2', 'female'], ['T', 'total']]) {
    const counts = rows.filter(row => row.dim_3 === code);
    assert(counts.length === 101, `Expected 101 national INE ages for ${field}`);
    const byAge = new Map(counts.map(row => [Number.parseInt(row.dim_4_t, 10), Number(row.valor)]));
    for (const group of opening) {
      approximatelyEqual(group[field], byAge.get(group.age), 0, `INE ${field} age ${group.age}`);
    }
  }
  console.log('INE 2025 matched all 202 opening age/sex counts and 101 age totals.');
}

assert(europop.years[0] === 2025, 'EUROPOP snapshot must start in 2025');
assert(europop.years.at(-1) === 2100, 'EUROPOP snapshot must end in 2100');
assert(europop.years.length === 76, 'EUROPOP snapshot must contain 76 annual observations');
assert(
  europop.years.every((year, index) => year === 2025 + index),
  'EUROPOP snapshot years must be continuous'
);
assert(
  europop.metadata.validation.maxTransitionReproductionError === 0,
  'Official cohort transitions must reproduce with zero error'
);
assert(
  europop.metadata.validation.maxBirthReproductionError === 0,
  'Official birth totals must reproduce with zero error'
);

const year2026Index = 1;
approximatelyEqual(
  europop.fertility.baseline[year2026Index].reduce(
    (total, rate) => total + rate,
    0
  ),
  1.46506,
  1e-12,
  '2026 baseline TFR'
);
approximatelyEqual(
  ['male', 'female'].reduce((total, sex) => (
    total + europop.migration.baseline[sex][year2026Index]
      .reduce((subtotal, value) => subtotal + value, 0)
  ), 0),
  132517,
  0,
  '2026 baseline net migration'
);

for (const mortality of ['baseline', 'lower']) {
  for (const sex of ['male', 'female']) {
    for (const annualFactors of europop.survival[mortality][sex]) {
      assert(
        annualFactors.every((factor) => factor >= 0 && factor <= 1),
        `${mortality}/${sex} survival factors must remain in [0, 1]`
      );
    }
  }
}

// Eurostat proj_25ndbi, PT, BSL, LBIRTH, 2025-2099. Keep an independent
// target here because the snapshot contains calibrated exposure factors.
const publishedBirths = [
  87733, 90430, 90784, 90884, 90706, 90205, 89343, 88255, 87089, 85854,
  85103, 84313, 83481, 82614, 81724, 80818, 79905, 79010, 78156, 77366,
  76667, 76053, 75507, 75033, 74631, 74295, 74018, 73805, 73654, 73553,
  73492, 73453, 73419, 73382, 73325, 73244, 73143, 73019, 72861, 72667,
  72439, 72170, 71862, 71532, 71184, 70825, 70464, 70102, 69747, 69405,
  69080, 68772, 68474, 68189, 67926, 67691, 67486, 67307, 67154, 67024,
  66913, 66816, 66737, 66675, 66624, 66581, 66549, 66520, 66491, 66461,
  66428, 66390, 66345, 66294, 66235,
];

// Replay the entire baseline through the real engine, without restarting
// from each year's expected result or applying the newer INE observations.
const baseline = { ...SCENARIO_PRESETS[DEFAULT_SCENARIO].params, useIneUpdates: false };
const opening = europop.referencePopulation[2025];
let population = opening.male.map((male, age) => ({
  age, male, female: opening.female[age], total: male + opening.female[age],
}));
assert(population.length === 101, 'Expected single ages 0-99 and the 100+ cohort');
for (const [index, births] of publishedBirths.entries()) {
  const year = 2025 + index;
  assert(europop.transitionYears[index] === year, `Missing transition year ${year}`);
  const { nextPopulation, change } = advancePopulation(population, year, baseline);
  approximatelyEqual(change.births, births, 0, `Eurostat births in ${year}`);
  for (const { age, male, female } of nextPopulation) {
    const expected = europop.referencePopulation[year + 1];
    approximatelyEqual(male, expected.male[age], 0, `${year + 1} male age ${age}`);
    approximatelyEqual(female, expected.female[age], 0, `${year + 1} female age ${age}`);
  }
  population = nextPopulation;
}

const ss = economics.socialSecurity.officialExecution2025;
approximatelyEqual(
  ss.effectiveRevenue - ss.effectiveExpenditure,
  ss.balance,
  0,
  '2025 Social Security balance'
);
approximatelyEqual(
  economics.healthcare.publicExpenditure2025 /
    economics.healthcare.totalExpenditure2025,
  economics.healthcare.publicShare,
  1e-15,
  '2025 public healthcare share'
);
approximatelyEqual(
  economics.socialSecurity.totalPublicPensionExpenditure2025 /
    economics.productivity.gdp2025 * 100,
  economics.publicPensions.spendingShareOfGdpKeyframes[0].value,
  1e-12,
  '2025 public pension share of GDP'
);

approximatelyEqual(
  economics.healthcare.publicExpenditure2025 / economics.productivity.gdp2025 * 100,
  economics.healthcare.publicSpendingShareOfGdpKeyframes[0].value,
  1e-12,
  '2025 public healthcare share of GDP'
);

console.log('Model data validation passed');
console.log('EUROPOP2025 replay from the original stock matched 75 annual birth totals and 15,150 age/sex counts.');
