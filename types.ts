export interface AgeGroup {
  age: number;
  male: number;
  female: number;
  total: number;
}

export interface EconomicMetrics {
  realGdpPerCapita: number; // Annual output per resident in 2025 EUR
  noGrowthGdpPerCapita: number; // Same employment, fixed 2025 output per worker
  productivityFactor: number; // Cumulative real output per worker relative to 2025
  demographicGdpPerCapita: number; // Projected age mix, 2026 age-specific employment and retirement
  fixedRetirementGdpPerCapita: number; // Selected employment assumptions, retirement held at its 2026 age
  // Employment
  actualWorkforce: number;           // People actually employed
  laborUtilizationRate: number;      // Total workers (incl. post-retirement) / working-age pop

  // Social Security
  totalSSContributions: number;      // Constant 2025 EUR/year
  publicPensionSpending: number;     // SS + CGA, constant 2025 EUR/year
  ssBalance: number;                 // Effective revenue - expenditure, constant 2025 EUR/year
  ssBalancePerWorker: number;        // Constant 2025 EUR/year per worker

  // Healthcare
  totalHealthcareCost: number;       // Public + private, constant 2025 EUR/year
  publicHealthcareCost: number;      // Constant 2025 EUR/year
  healthcareCostPerWorker: number;   // Constant 2025 EUR/year per worker

  // Public pensions + public healthcare
  ageRelatedSpendingPerWorker: number;
  ageRelatedSpendingShareOfGdp: number;
}

export interface YearData {
  year: number;
  // Calendar-year flows that led to this 1 January stock.
  changeSincePreviousYear?: { births: number; deaths: number; netMigration: number };
  population: AgeGroup[];
  totalPopulation: number;
  workingAgePop: number;
  retiredPop: number;
  childPop: number;
  oldAgeDependencyRatio: number; // Standard definition: age 65+ / age 15-64 * 100
  medianAge: number;
  // Minimum constant rate to maintain the opening benchmark in every future
  // year up to this one. Null at the opening or if the target is impossible.
  minimumProductivityGrowthRate: number | null;
  assumptions: {
    productivityGrowthRate: number;
    fertilityRate: number;
    netMigration: number;
    retirementAge: number;
  };
  economic: EconomicMetrics;
}

// Scenario type for preset configurations
export type ScenarioType = 'low' | 'medium' | 'high' | 'custom';

export const START_YEAR = 2026;
export const END_YEAR = 2100;
export const MAX_PRODUCTIVITY_GROWTH = 0.03;
export type ProductivityPath = 'historical' | 'ec' | number;
export type ProductivityChoice = ProductivityPath | 'break-even';
export const DEFAULT_SCENARIO = 'medium';

// Mortality improvement rates by sex (annual rate of decrease in age-specific mortality)
export interface MortalityImprovementRate {
  male: number;   // Annual improvement rate (e.g., 0.01 for 1%)
  female: number; // Annual improvement rate (e.g., 0.008 for 0.8%)
}

export interface SimulationParams {
  retirementAge: number;
  retirementAgePath?: Array<{ year: number; value: number }>;
  fertilityRate: number; // Children per woman
  netMigration: number; // Long-run annual net migration after convergence
  initialNetMigration?: number; // Initial projection-year net migration, when different from long-run trend
  migrationConvergenceYear?: number; // Year when migration reaches the long-run annual level
  mortalityImprovement: MortalityImprovementRate; // Configurable mortality improvement rates
  // Economic parameters
  productivityGrowthRate?: ProductivityPath; // Fixed annual fraction or named path, defaults to Portugal's 2005–25 pace
  workforceEntryAgeShift: number; // Years to shift workforce entry (0=current, +2=2 years later due to more education)
  employmentRateAdjustment: number; // Proportional change (0=baseline, +0.05=5% lower employment)
  // Manual edits override just the selected component of the annual path.
  projectionProfile?: Partial<import('./data/projectionAssumptions').ProjectionProfile>;
  useIneUpdates?: boolean;
}

// Scenario definition for presets
export interface ScenarioDefinition {
  name: string;
  description: string;
  params: SimulationParams;
}

const PORTUGAL_RETIREMENT_AGE_2026 = 66 + 9 / 12;
// Enacted through 2027. Hold the provisional 2028 estimate through 2030,
// then interpolate to the EC 2024 Ageing Report country fiche's 2040 anchor.
// https://www.rtp.pt/noticias/economia/idade-da-reforma-deve-subir-para-67-anos-em-2028_n1782033
export const PORTUGAL_STATUTORY_RETIREMENT_AGE_PATH = [
  { year: 2026, value: PORTUGAL_RETIREMENT_AGE_2026 },
  { year: 2027, value: 66 + 11 / 12 },
  { year: 2028, value: 67 },
  { year: 2030, value: 67 },
  { year: 2040, value: 67 + 6 / 12 },
  { year: 2050, value: 68 + 1 / 12 },
  { year: 2060, value: 68 + 7 / 12 },
  { year: 2070, value: 69 + 2 / 12 },
  { year: 2100, value: 69 + 2 / 12 },
];

// Presets start from EUROPOP2025. The optional update applies recent INE
// observations and DemoSim's age-based migration adjustment to all three.
export const SCENARIO_PRESETS: Record<Exclude<ScenarioType, 'custom'>, ScenarioDefinition> = {
  low: {
    name: 'Low',
    description: 'Lower fertility and migration, later workforce entry and 3% lower employment rates.',
    params: {
      useIneUpdates: true,
      retirementAge: PORTUGAL_RETIREMENT_AGE_2026,
      retirementAgePath: PORTUGAL_STATUTORY_RETIREMENT_AGE_PATH,
      fertilityRate: 1.46506,
      initialNetMigration: 87506,
      netMigration: 22305,
      migrationConvergenceYear: 2100,
      mortalityImprovement: { male: 0.005, female: 0.004 },
      projectionProfile: {
        fertility: 'lower',
        mortality: 'baseline',
        migration: 'lower',
      },
      workforceEntryAgeShift: 1,    // People enter workforce 1 year later (more education/fewer jobs)
      employmentRateAdjustment: 0.03  // Employment rates 3% below the 2025 age profile
    }
  },
  medium: {
    name: 'Central',
    description: 'Central demographic assumptions with current employment patterns. No scenario has an assigned probability.',
    params: {
      useIneUpdates: true,
      retirementAge: PORTUGAL_RETIREMENT_AGE_2026,
      retirementAgePath: PORTUGAL_STATUTORY_RETIREMENT_AGE_PATH,
      fertilityRate: 1.46506,
      initialNetMigration: 132517,
      netMigration: 35716,
      migrationConvergenceYear: 2100,
      mortalityImprovement: { male: 0.010, female: 0.008 },
      projectionProfile: {
        fertility: 'baseline',
        mortality: 'baseline',
        migration: 'baseline',
      },
      workforceEntryAgeShift: 0,    // Current workforce entry patterns
      employmentRateAdjustment: 0     // 2025 age-specific employment rates
    }
  },
  high: {
    name: 'High',
    description: 'Higher migration, lower mortality, earlier workforce entry and 2% higher employment rates.',
    params: {
      useIneUpdates: true,
      retirementAge: PORTUGAL_RETIREMENT_AGE_2026,
      retirementAgePath: PORTUGAL_STATUTORY_RETIREMENT_AGE_PATH,
      fertilityRate: 1.46506,
      initialNetMigration: 178171,
      netMigration: 49169,
      migrationConvergenceYear: 2100,
      mortalityImprovement: { male: 0.015, female: 0.012 },
      projectionProfile: {
        fertility: 'baseline',
        mortality: 'lower',
        migration: 'higher',
      },
      workforceEntryAgeShift: -1,   // Earlier workforce entry (better vocational training)
      employmentRateAdjustment: -0.02 // Employment rates 2% above the 2025 age profile
    }
  }
};
