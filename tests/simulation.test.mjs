import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SCENARIO, END_YEAR, SCENARIO_PRESETS, START_YEAR } from '../types.ts';
import { advancePopulation, allocateMigration, migrationAdjustment, runSimulation } from '../utils/simulation.ts';
import { breakEvenRate, comparisonYear, productivityImpact } from '../utils/productivity.ts';
import { getEuropopNetMigration, getEuropopTotalFertilityRate } from '../data/projectionAssumptions.ts';

const defaults = SCENARIO_PRESETS[DEFAULT_SCENARIO].params;
const simulate = (params = defaults) => runSimulation(START_YEAR, END_YEAR, params);
const central = simulate();
const sum = (population, key = 'total') => population.reduce((total, row) => total + row[key], 0);
const close = (actual, expected, tolerance = 1e-10) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `Expected ${expected}, received ${actual}`);

test('the opening dashboard and full simulation share the revised INE population and central path', () => {
  assert.deepEqual(defaults.projectionProfile, {
    fertility: 'baseline', mortality: 'baseline', migration: 'baseline',
  });
  assert.equal(defaults.useIneUpdates, true);
  const [opening] = central;
  assert.deepEqual(runSimulation(2026, 2026, defaults), [opening]);
  assert.equal(opening.changeSincePreviousYear, undefined);
  assert.equal(opening.totalPopulation, 11_424_031);
  assert.equal(sum(opening.population, 'male'), 5_587_729);
  assert.equal(sum(opening.population, 'female'), 5_836_302);
  assert.equal(sum(opening.population.slice(85), 'male'), 144_412);
  assert.equal(sum(opening.population.slice(85), 'female'), 269_950);
  assert.deepEqual(opening.population.at(-1), { age: 100, male: 710, female: 3433, total: 4143 });
  assert.equal(opening.medianAge.toFixed(1), '45.8');
  assert.equal((100 * sum(opening.population.slice(65)) / opening.childPop).toFixed(1), '188.8');
  assert.equal(opening.assumptions.retirementAge, 66 + 9 / 12);
  assert.equal(central[1].assumptions.retirementAge, 66 + 11 / 12);
  assert.equal(central[2].assumptions.retirementAge, 67);
  assert.ok(central.every(row => Number.isInteger(row.assumptions.retirementAge * 12)));
});

test('the INE update uses resident events and rejoins Eurostat fertility in 2034', () => {
  const [opening, following] = central;
  // INE November 2026 bulletin, table 1. Fill missing months from 2025.
  assert.deepEqual(following.changeSincePreviousYear, {
    births: 72_736 + 7_464 + 7_469,
    deaths: 108_464 + 12_796,
    netMigration: Math.round(0.8 * (254_253 - 179_948 - 11_593) + 0.2 * 132_517),
  });
  assert.equal(opening.assumptions.fertilityRate.toFixed(2), '1.29');
  assert.equal(following.totalPopulation, 11_467_113);
  // Regression checkpoints for the rebased model, separate from Eurostat's stocks.
  assert.deepEqual(central.filter(row => [2031, 2050, 2100].includes(row.year))
    .map(row => row.totalPopulation), [11_576_331, 11_404_040, 9_164_528]);
  for (const { year, assumptions } of central) {
    if (year >= 2034) close(assumptions.fertilityRate, getEuropopTotalFertilityRate(year, 'baseline'));
  }
  const original = simulate({ ...defaults, useIneUpdates: false });
  assert.deepEqual(original[0].population, opening.population);
  close(original[0].assumptions.fertilityRate, 1.46506);
  assert.equal(original[0].assumptions.netMigration, 132_517);
  assert.equal(original[1].changeSincePreviousYear.births, 99_480);
  assert.equal(original.at(-1).totalPopulation, 9_044_623);
});

test('Central blends in the age gap over five years while preserving published scenario gaps', () => {
  // 2009–18 changes from INE Demographic Statistics 2019, table 6.1.1.
  const flows = [15408, 3815, -24331, -37352, -36232, -30056, -10481, -8348, 4886, 11570];
  const changes = flows.slice(1).map((n, i) => Math.abs(n - flows[i])).sort((a, b) => a - b);
  assert.equal(changes[4], 11_593);
  assert.deepEqual(central.slice(0, 10).map(row => row.assumptions.netMigration), [
    76_673, 78_064, 72_680, 63_505, 51_097, 41_784, 43_503, 45_115, 46_503, 48_905,
  ]);
  for (const [i, { year, assumptions, population }] of central.entries()) {
    const gap = (sum(population.slice(60, 65)) - sum(population.slice(15, 20))) / 5;
    const published = getEuropopNetMigration(year, 'baseline');
    const reference = published + Math.max(0, 4 - i) / 5 * (62_712 - published);
    const weight = Math.min(i, 5) / 10;
    assert.equal(assumptions.netMigration, Math.round(reference * (1 - weight) + gap * weight));
  }
  for (const preset of Object.values(SCENARIO_PRESETS)) {
    const variant = preset.params.projectionProfile.migration;
    const updated = simulate(preset.params);
    const raw = simulate({ ...preset.params, useIneUpdates: false });
    for (const [i, { year, assumptions }] of updated.entries()) {
      const published = getEuropopNetMigration(year, variant);
      assert.equal(raw[i].assumptions.netMigration, published);
      assert.equal(assumptions.netMigration - central[i].assumptions.netMigration,
        published - getEuropopNetMigration(year, 'baseline'));
    }
  }
});

test('a different first scenario or fertility edit cannot change the Central migration path', async () => {
  const fresh = await import('../utils/simulation.ts?independent-migration');
  const flows = rows => rows.map(row => row.assumptions.netMigration);
  const first = fresh.runSimulation(START_YEAR, 2040, SCENARIO_PRESETS.low.params);
  assert.deepEqual(first, runSimulation(START_YEAR, 2040, SCENARIO_PRESETS.low.params));
  const fertilityOnly = fresh.runSimulation(START_YEAR, END_YEAR, {
    ...defaults, projectionProfile: { ...defaults.projectionProfile, fertility: undefined },
    fertilityRate: 0.9,
  });
  assert.notEqual(fertilityOnly.at(-1).totalPopulation, central.at(-1).totalPopulation);
  assert.deepEqual(flows(fertilityOnly), flows(central));
  assert.deepEqual(fresh.runSimulation(START_YEAR, END_YEAR, defaults), central);
});

test('only swings above five typical changes start the return immediately, in either direction', () => {
  const path = change => Array.from({ length: 10 }, (_, i) =>
    migrationAdjustment(2026 + i, 0, 100 - change, 100, 10));
  assert.deepEqual(path(50), [110, 110, 110, 110, 110, 88, 66, 44, 22, 0]);
  assert.deepEqual(path(51), [88, 66, 44, 22, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(path(-51), [72, 54, 36, 18, 0, 0, 0, 0, 0, 0]);
  assert.equal(migrationAdjustment(2026, 90, 97, 100, 10), 11.5);
});

test('signed migration remains bounded when offsetting flows almost or exactly cancel', () => {
  // Condense the EUROPOP2015 projection for 2019 to its positive and
  // negative components. They sum to +3, with magnitudes totaling 10,523.
  const archived = { male: [5263], female: [-5260] };
  assert.deepEqual(allocateMigration(-7281, archived), { male: [1620], female: [-8901] });
  assert.deepEqual(allocateMigration(11503, archived), { male: [11015], female: [488] });
  for (const net of [3, 0, -3]) {
    const published = { male: [5263, 0], female: [0, net - 5263] };
    assert.deepEqual(allocateMigration(net, published), published);
    for (const target of [-7281, 0, 11503]) {
      const { male, female } = allocateMigration(target, published);
      const values = [...male, ...female];
      assert.ok(values.every(Number.isSafeInteger));
      assert.equal(values.reduce((a, b) => a + b, 0), target);
      const magnitude = 5263 + Math.abs(net - 5263);
      assert.ok(values.reduce((a, b) => a + Math.abs(b), 0) <= magnitude + Math.abs(target - net));
      assert.equal(male[1], 0);
      assert.equal(female[0], 0);
    }
  }
  const empty = { male: Array(101).fill(0), female: Array(101).fill(0) };
  assert.deepEqual(allocateMigration(1701, empty), allocateMigration(1701));
  assert.throws(() => allocateMigration(NaN), /whole number/);
});

test('a depleted cohort redistributes departures up to the national population limit', () => {
  const sparse = central[0].population.map(({ age }) => ({
    age, male: age === 30 ? 1000 : 0, female: 0, total: age === 30 ? 1000 : 0,
  }));
  const custom = { ...defaults, projectionProfile: undefined, fertilityRate: 0 };
  for (const requested of [-500, -2000]) {
    const { change, nextPopulation } = advancePopulation(sparse, 2026, custom, undefined, requested);
    const survivors = 1000 - change.deaths;
    assert.equal(change.netMigration, Math.max(-survivors, requested));
    assert.equal(sum(nextPopulation), Math.max(0, survivors + requested));
    assert.ok(nextPopulation.every(r => r.male >= 0 && r.female === 0 && r.total === r.male));
  }
});

test('all annual stocks reconcile by age, sex, births, deaths and migration', () => {
  for (const useIneUpdates of [true, false]) {
    const paths = ['low', 'medium', 'high'].map(key =>
      simulate({ ...SCENARIO_PRESETS[key].params, useIneUpdates }));
    const [low, middle, high] = paths;
    for (const path of paths) {
      assert.equal(path.length, 75);
      for (const [i, row] of path.entries()) {
        const { population, totalPopulation, workingAgePop, retiredPop, childPop } = row;
        assert.equal(row.year, 2026 + i);
        assert.equal(population.length, 101);
        for (const [age, group] of population.entries()) {
          assert.equal(group.age, age);
          assert.equal(group.male + group.female, group.total);
          assert.ok([group.male, group.female].every(n => Number.isSafeInteger(n) && n >= 0));
        }
        assert.equal(totalPopulation, sum(population));
        assert.equal(childPop + workingAgePop + retiredPop, totalPopulation);
        assert.equal(childPop, sum(population.slice(0, 15)));
        close(row.oldAgeDependencyRatio, 100 * sum(population.slice(65)) / sum(population.slice(15, 65)));
        assert.ok(Object.values(row.economic).every(Number.isFinite));
        if (i === 0) continue;
        const { births, deaths, netMigration } = row.changeSincePreviousYear;
        assert.equal(netMigration, path[i - 1].assumptions.netMigration);
        assert.equal(totalPopulation, path[i - 1].totalPopulation + births - deaths + netMigration);
        assert.ok(low[i].totalPopulation < middle[i].totalPopulation);
        assert.ok(middle[i].totalPopulation < high[i].totalPopulation);
      }
    }
  }
});

test('opening fiscal accounts match CFP, EU-LFS and Eurostat SHA with revised GDP', () => {
  const base = central[0].economic;
  assert.equal(base.actualWorkforce, 5_275_300);
  close(base.totalSSContributions, 30_152_000_000, 0.01);
  close(base.ssBalance, 44_810_000_000 - 38_153_000_000, 0.01);
  close(base.publicPensionSpending, 37_589_000_000, 0.01);
  close(base.publicHealthcareCost, 19_970_700_000, 0.01);
  close(base.totalHealthcareCost, 31_877_680_000, 0.01);
  close(base.ageRelatedSpendingShareOfGdp, 100 * (37589 + 19970.7) / 308538.2);
  const next = central[1].economic;
  close(next.totalSSContributions / base.totalSSContributions,
    next.actualWorkforce / base.actualWorkforce * (105.990 / 92.519) ** (2 / 20));
});

test('changing one assumption leaves unrelated annual paths intact', () => {
  const fixedAge = simulate({ ...defaults, retirementAge: 68, retirementAgePath: undefined });
  const migrationOnly = simulate({
    ...defaults, projectionProfile: { ...defaults.projectionProfile, migration: undefined },
    netMigration: -10_000, initialNetMigration: undefined, migrationConvergenceYear: undefined,
  });
  for (const [i, year] of central.entries()) {
    assert.deepEqual(fixedAge[i].population, year.population);
    assert.equal(fixedAge[i].oldAgeDependencyRatio, year.oldAgeDependencyRatio);
    assert.equal(migrationOnly[i].assumptions.fertilityRate, year.assumptions.fertilityRate);
    assert.equal(migrationOnly[i].assumptions.netMigration, -10_000);
    if (i) assert.equal(migrationOnly[i].changeSincePreviousYear.netMigration, -10_000);
  }
  assert.notEqual(fixedAge[0].economic.actualWorkforce, central[0].economic.actualWorkforce);
});

test('custom emigration cannot take people from empty cohorts or generate nonfinite metrics', () => {
  const path = simulate({
    ...defaults, projectionProfile: undefined, initialNetMigration: undefined,
    netMigration: -500_000, fertilityRate: 0,
  });
  for (const year of path) {
    assert.ok(year.population.every(row => row.male >= 0 && row.female >= 0));
    assert.ok(Object.values(year.economic).every(Number.isFinite));
  }
  assert.equal(path.at(-1).totalPopulation, 0);
});

test('invalid years and nonfinite inputs fail before projecting', () => {
  for (const end of [2025, 2026.5, 2101, NaN]) {
    assert.throws(() => runSimulation(START_YEAR, end, defaults), /Invalid end year/);
  }
  assert.throws(() => simulate({ ...defaults, employmentRateAdjustment: NaN }), /finite/);
});

test('the default uses the full Portuguese CAGR and the EC path remains selectable', () => {
  const historical = simulate({ ...defaults, productivityGrowthRate: 'historical' });
  const ec = simulate({ ...defaults, productivityGrowthRate: 'ec' });
  const accelerated = simulate({ ...defaults, productivityGrowthRate: 0.03 });
  for (const [i, row] of central.entries()) {
    close(row.assumptions.productivityGrowthRate, (105.990 / 92.519) ** (1 / 20) - 1);
    assert.deepEqual(row.economic, historical[i].economic);
    assert.equal(row.minimumProductivityGrowthRate, ec[i].minimumProductivityGrowthRate);
  }
  const target = 2050 - START_YEAR;
  // Isolate productivity from changes to the underlying demographic projection.
  const flat = central[target].economic.noGrowthGdpPerCapita;
  close(central[target].economic.realGdpPerCapita / flat, (105.990 / 92.519) ** (25 / 20));
  close(ec[target].economic.realGdpPerCapita / flat, 1.5658087497194826);
  close(accelerated[target].economic.realGdpPerCapita / flat, 1.03 ** 25);
  close(ec[1].assumptions.productivityGrowthRate, 0.015);
  close(ec[target].assumptions.productivityGrowthRate, 0.02);
  close(ec.at(-1).assumptions.productivityGrowthRate, 0.012);
});

test('real GDP per resident compares identical employment paths in constant 2025 euros', () => {
  const flat = simulate({ ...defaults, productivityGrowthRate: 0 });
  const slow = simulate({ ...defaults, productivityGrowthRate: 0.005 });
  const opening = 308_538_200_000 / 11_424_031;
  close(central[0].economic.realGdpPerCapita, opening);
  close(flat[2050 - START_YEAR].economic.realGdpPerCapita, 23762.90, 0.01);

  for (const [i, row] of central.entries()) {
    const fixed = flat[i].economic;
    const years = i === 0 ? 0 : row.year - 2025;
    const factor = 1.005 ** years;
    assert.deepEqual(flat[i].population, row.population);
    assert.equal(fixed.actualWorkforce, row.economic.actualWorkforce);
    close(fixed.realGdpPerCapita, row.economic.noGrowthGdpPerCapita);
    close(fixed.realGdpPerCapita, (308_538_200_000 / 5_275_300) * fixed.actualWorkforce / row.totalPopulation);
    close(slow[i].economic.realGdpPerCapita, fixed.realGdpPerCapita * factor, 1e-8);
    close(slow[i].economic.ssBalance, fixed.ssBalance * factor, 0.01);
    close(fixed.ageRelatedSpendingShareOfGdp, row.economic.ageRelatedSpendingShareOfGdp);
    assert.equal(flat[i].minimumProductivityGrowthRate, row.minimumProductivityGrowthRate);
  }
});

test('the no-growth comparison matches stagnation under the same demographic assumptions', () => {
  for (const { params } of Object.values(SCENARIO_PRESETS)) {
    const projected = simulate(params);
    const stagnant = simulate({ ...params, productivityGrowthRate: 0 });
    for (const [i, row] of projected.entries()) {
      const impact = productivityImpact(central[0], row);
      close(impact.noGrowthGain, stagnant[i].economic.realGdpPerCapita - central[0].economic.realGdpPerCapita);
      close(impact.monthlyGap * 12, row.economic.realGdpPerCapita - stagnant[i].economic.realGdpPerCapita);
      close(productivityImpact(central[0], stagnant[i]).monthlyGap, 0);
    }
  }
});

test('demographics precede retirement in the 2050 comparison', () => {
  const opening = central[0];
  const target = central[2050 - START_YEAR];
  const impact = productivityImpact(opening, target);
  close(impact.potentialGain, opening.economic.realGdpPerCapita * ((105.990 / 92.519) ** (25 / 20) - 1));
  close(impact.demographicShare, 0.8582036888);
  close(impact.shareOffset, 0.7688840198);
  close(impact.ageMixEffect, -4292.66, 0.01);
  close(impact.employmentEffect, 0);
  close(impact.retirementEffect, 446.77, 0.01);
  close(impact.netGain, 1156.02, 0.01);
  assert.equal(Math.round(impact.monthlyGap), 367);
  assert.equal(Math.round(impact.retirementEffect / 12), 37);
  close(impact.openingRetirementAge, 66 + 9 / 12);
  close(impact.targetRetirementAge, 68 + 1 / 12);
});

test('each effect matches a separate simulation holding other inputs fixed', () => {
  const opening = central[0];
  const baseline = { retirementAgePath: undefined, retirementAge: opening.assumptions.retirementAge };
  for (const params of [
    ...Object.values(SCENARIO_PRESETS).map(preset => preset.params),
    { ...defaults, retirementAgePath: undefined, retirementAge: 60, employmentRateAdjustment: 0.1 },
    { ...defaults, retirementAgePath: undefined, retirementAge: 75, productivityGrowthRate: 'ec' },
    { ...defaults, productivityGrowthRate: 0 },
  ]) {
    const path = simulate(params);
    const fixed = simulate({ ...params, ...baseline });
    const demographics = simulate({ ...params, ...baseline, workforceEntryAgeShift: 0, employmentRateAdjustment: 0 });
    for (const [i, row] of path.entries()) {
      const { potentialGain, employmentEffect, ageMixEffect, retirementEffect, netGain, shareOffset, demographicShare } =
        productivityImpact(opening, row);
      const ageOnly = demographics[i].economic.realGdpPerCapita;
      const atFixedAge = fixed[i].economic.realGdpPerCapita;
      close(ageMixEffect, ageOnly - opening.economic.realGdpPerCapita - potentialGain);
      close(employmentEffect, atFixedAge - ageOnly);
      close(retirementEffect, row.economic.realGdpPerCapita - atFixedAge);
      close(potentialGain + ageMixEffect + employmentEffect + retirementEffect, netGain);
      close(netGain, row.economic.realGdpPerCapita - opening.economic.realGdpPerCapita);
      if (potentialGain > 0) {
        close(potentialGain * (1 - shareOffset), netGain);
        close(demographicShare, productivityImpact(opening, demographics[i]).shareOffset);
      } else {
        assert.equal(demographicShare, null);
        assert.equal(shareOffset, null);
      }
    }
  }
});

test('offsets allow a boost or a loss greater than the gain and skip undefined shares', () => {
  const opening = central[0];
  const stagnant = simulate({ ...defaults, productivityGrowthRate: 0 });
  const high = simulate(SCENARIO_PRESETS.high.params);
  const slow = simulate({ ...defaults, productivityGrowthRate: 0.001 });
  assert.equal(productivityImpact(opening, opening).shareOffset, null);
  assert.equal(productivityImpact(opening, stagnant.at(-1)).shareOffset, null);
  assert.equal(productivityImpact(opening, { ...opening, totalPopulation: 0 }), null);
  assert.ok(productivityImpact(opening, high[1]).shareOffset < 0);
  assert.ok(productivityImpact(opening, slow[2050 - START_YEAR]).shareOffset > 1);
});

test('the minimum rate covers every future year, including a dip before the target', () => {
  const benchmark = central[0].economic.realGdpPerCapita;
  assert.equal(central[0].minimumProductivityGrowthRate, null);
  assert.equal(comparisonYear(START_YEAR), 2050);
  const target = central[comparisonYear(START_YEAR) - START_YEAR];
  const rate = target.minimumProductivityGrowthRate;
  close(rate, 0.00514534816140);
  const match = simulate({ ...defaults, productivityGrowthRate: rate });
  close(match[2049 - START_YEAR].economic.realGdpPerCapita, benchmark, 1e-7);
  const step = breakEvenRate(target);
  close(step, 0.0052);
  close(breakEvenRate(central[comparisonYear(2040) - START_YEAR]), 0.0044);
  const covers = growth => runSimulation(START_YEAR, target.year, { ...defaults, productivityGrowthRate: growth })
    .every(row => row.economic.realGdpPerCapita >= benchmark);
  assert.ok(covers(step));
  assert.ok(!covers(step - 0.0001));

  // Higher and lower employment still use the same observed opening benchmark.
  const high = simulate(SCENARIO_PRESETS.high.params);
  const low = simulate(SCENARIO_PRESETS.low.params);
  assert.equal(high[1].minimumProductivityGrowthRate, 0);
  assert.ok(low[1].minimumProductivityGrowthRate > rate);
  for (const rows of [high, low, central]) {
    const minimum = rows.at(-1).minimumProductivityGrowthRate;
    const values = rows.slice(1).map(row => row.economic.noGrowthGdpPerCapita * (1 + minimum) ** (row.year - 2025));
    close(Math.min(...values), benchmark, 1e-7);
  }
});

test('invalid productivity overrides are rejected and a depleted workforce has no feasible rate', () => {
  for (const productivityGrowthRate of [NaN, Infinity, -0.01, 0.031, 'unknown']) {
    assert.throws(() => simulate({ ...defaults, productivityGrowthRate }), /finite|productivity/);
  }
  const empty = simulate({
    ...defaults, projectionProfile: undefined, initialNetMigration: undefined,
    netMigration: -500_000, fertilityRate: 0,
  }).at(-1);
  assert.equal(empty.minimumProductivityGrowthRate, null);
  assert.equal(breakEvenRate(empty), null);
});
