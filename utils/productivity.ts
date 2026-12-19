import { START_YEAR, type YearData } from '../types.ts';

export const comparisonYear = (year: number) => year === START_YEAR ? 2050 : year;

// Keep the opening preview small when passing it from the server.
export type GrowthTarget = Pick<YearData, 'year' | 'assumptions' | 'minimumProductivityGrowthRate'>;

// Use the lowest slider step that covers every year through the target.
export function breakEvenRate(target?: GrowthTarget) {
  const minimum = target?.minimumProductivityGrowthRate;
  return minimum == null ? null : Math.ceil(minimum * 10000) / 10000;
}

// Annual euros per resident at the target date. First vary output per worker,
// then age-specific employment, then the population's age composition.
export function productivityImpact(opening: YearData, target: YearData) {
  if (!target.totalPopulation) return null;
  const base = opening.economic.realGdpPerCapita;
  const { productivityFactor, fixedAgeMixGdpPerCapita, realGdpPerCapita } = target.economic;
  const fixedWorkerShare = base * productivityFactor;
  const potentialGain = fixedWorkerShare - base;
  const netGain = realGdpPerCapita - base;
  return {
    potentialGain,
    employmentEffect: fixedAgeMixGdpPerCapita - fixedWorkerShare,
    ageMixEffect: realGdpPerCapita - fixedAgeMixGdpPerCapita,
    netGain,
    noGrowthGain: target.economic.noGrowthGdpPerCapita - base,
    // Compare the unrounded paths before converting to monthly euros.
    monthlyGap: (realGdpPerCapita - target.economic.noGrowthGdpPerCapita) / 12,
    shareOffset: potentialGain > 0 ? (potentialGain - netGain) / potentialGain : null,
  };
}
