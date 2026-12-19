import { START_YEAR, type YearData } from '../types.ts';

export const comparisonYear = (year: number) => year === START_YEAR ? 2050 : year;

// Keep the opening preview small when passing it from the server.
export type GrowthTarget = Pick<YearData, 'year' | 'assumptions' | 'minimumProductivityGrowthRate'>;

// Use the lowest slider step that covers every year through the target.
export function breakEvenRate(target?: GrowthTarget) {
  const minimum = target?.minimumProductivityGrowthRate;
  return minimum == null ? null : Math.ceil(minimum * 10000) / 10000;
}

// Start with productivity, then apply demographics, employment and retirement.
// Applying retirement last isolates the slider's effect on the projected population.
export function productivityImpact(opening: YearData, target: YearData) {
  if (!target.totalPopulation) return null;
  const base = opening.economic.realGdpPerCapita;
  const { productivityFactor, demographicGdpPerCapita, fixedRetirementGdpPerCapita, realGdpPerCapita } = target.economic;
  const fixedWorkerShare = base * productivityFactor;
  const potentialGain = fixedWorkerShare - base;
  const netGain = realGdpPerCapita - base;
  const ageMixEffect = demographicGdpPerCapita - fixedWorkerShare;
  const retirementEffect = realGdpPerCapita - fixedRetirementGdpPerCapita;
  return {
    potentialGain,
    ageMixEffect,
    employmentEffect: fixedRetirementGdpPerCapita - demographicGdpPerCapita,
    retirementEffect,
    openingRetirementAge: opening.assumptions.retirementAge,
    targetRetirementAge: target.assumptions.retirementAge,
    demographicShare: potentialGain > 0 ? -ageMixEffect / potentialGain : null,
    netGain,
    noGrowthGain: target.economic.noGrowthGdpPerCapita - base,
    // Compare the unrounded paths before converting to monthly euros.
    monthlyGap: (realGdpPerCapita - target.economic.noGrowthGdpPerCapita) / 12,
    shareOffset: potentialGain > 0 ? (potentialGain - netGain) / potentialGain : null,
  };
}
