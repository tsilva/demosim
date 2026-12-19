import type { AgeGroup } from '../types';

export type AgeInterval = 1 | 5;

export function groupByAge(
  population: readonly Pick<AgeGroup, 'age' | 'male' | 'female'>[],
  interval: AgeInterval = 5,
) {
  const groups = Array.from({ length: 100 / interval + 1 }, (_, i) => {
    const age = i * interval;
    const label = age === 100 ? '100+' : interval === 1 ? String(age) : `${age}–${age + 4}`;
    return { label, male: 0, female: 0 };
  });
  for (const { age, male, female } of population) {
    const group = groups[Math.floor(Math.min(age, 100) / interval)];
    group.male += male;
    group.female += female;
  }
  return groups.reverse();
}

// Rows run oldest first. The open cohort takes one row above the age-100 boundary.
export function markerPosition(age: number, interval: AgeInterval) {
  return 100 * (1 - age / (100 + interval));
}

export function ageCategory(age: number, interval: AgeInterval, retirement: number) {
  if (age < 15) return 'Youth';
  if (age >= retirement) return 'Retirement age';
  if (age + interval > retirement) return 'Spans retirement age';
  return 'Working age';
}

export const formatRetirementAge = (age: number): string => {
  const years = Math.floor(age);
  const months = Math.round((age - years) * 12);

  if (months === 0) {
    return `${years}y`;
  }

  if (months === 12) {
    return `${years + 1}y`;
  }

  return `${years}y ${months}m`;
};
