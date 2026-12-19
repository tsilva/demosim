import assert from 'node:assert/strict';
import test from 'node:test';
import { populationData } from '../data/population2026.ts';
import { ageCategory, formatRetirementAge, groupByAge, markerPosition } from '../utils/ageBands.ts';

test('the overview includes every resident once, by sex, with oldest ages first', () => {
  const groups = groupByAge(populationData.data);
  assert.equal(groups.length, 21);
  assert.equal(groups[0].label, '100+');
  assert.equal(groups.at(-1).label, '0–4');
  assert.equal(groups.reduce((sum, group) => sum + group.male, 0), populationData.totalMale);
  assert.equal(groups.reduce((sum, group) => sum + group.female, 0), populationData.totalFemale);
});

test('five-year boundaries and the open cohort keep their own counts', () => {
  const groups = groupByAge([4, 5, 9, 99, 100, 101].map(age => ({ age, male: 1, female: 2 })));
  assert.deepEqual(groups.at(-1), { label: '0–4', male: 1, female: 2 });
  assert.deepEqual(groups.at(-2), { label: '5–9', male: 2, female: 4 });
  assert.deepEqual(groups[1], { label: '95–99', male: 1, female: 2 });
  assert.deepEqual(groups[0], { label: '100+', male: 2, female: 4 });
});

test('single ages regroup to the same male and female counts as the five-year view', () => {
  const single = groupByAge(populationData.data, 1);
  assert.equal(single.length, 101);
  assert.equal(single[0].label, '100+');
  assert.equal(single.at(-1).label, '0');
  for (const [index, band] of groupByAge(populationData.data).entries()) {
    const start = index === 0 ? 0 : 1 + (index - 1) * 5;
    const rows = single.slice(start, start + (index === 0 ? 1 : 5));
    for (const sex of ['male', 'female']) {
      assert.equal(rows.reduce((sum, row) => sum + row[sex], 0), band[sex]);
    }
  }
});

test('guide positions account for the open top row and fractional retirement ages', () => {
  for (const interval of [1, 5]) {
    const rowCount = 100 / interval + 1;
    const rowsFromTop = age => markerPosition(age, interval) * rowCount / 100;
    assert.ok(Math.abs(rowsFromTop(100) - 1) < 1e-10);
    assert.ok(Math.abs(rowsFromTop(15) - (rowCount - 15 / interval)) < 1e-10);
    assert.ok(Math.abs(rowsFromTop(66.75) - (rowCount - 66.75 / interval)) < 1e-10);
  }
  assert.equal(formatRetirementAge(66.75), '66y 9m');
  assert.equal(ageCategory(10, 5, 66.75), 'Youth');
  assert.equal(ageCategory(15, 5, 66.75), 'Working age');
  assert.equal(ageCategory(65, 5, 66.75), 'Spans retirement age');
  assert.equal(ageCategory(66, 1, 66.75), 'Spans retirement age');
  assert.equal(ageCategory(67, 1, 66.75), 'Retirement age');
  assert.equal(ageCategory(65, 5, 70), 'Working age');
});
