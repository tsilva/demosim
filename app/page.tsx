import App from '../App';
import { DEFAULT_SCENARIO, SCENARIO_PRESETS, START_YEAR } from '../types';
import { runSimulation } from '../utils/simulation';
import { comparisonYear, productivityImpact } from '../utils/productivity';

function openingView() {
  const rows = runSimulation(START_YEAR, comparisonYear(START_YEAR), SCENARIO_PRESETS[DEFAULT_SCENARIO].params);
  const target = rows[rows.length - 1];
  const { year, assumptions, minimumProductivityGrowthRate } = target;
  return {
    initialData: rows[0],
    initialImpact: productivityImpact(rows[0], target),
    initialGrowth: { year, assumptions, minimumProductivityGrowthRate },
  };
}

const initialView = openingView();

export default function HomePage() {
  return (
    <>
      <noscript>
        <section
          style={{
            maxWidth: '56rem',
            margin: '0 auto',
            padding: '2rem 1.25rem',
            fontFamily: 'sans-serif',
            color: '#0f172a',
          }}
        >
          <h1 style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>Portugal 2100 Simulator</h1>
          <p style={{ lineHeight: 1.6, color: '#334155' }}>
            Explore how fertility, migration, mortality, and retirement policy affect Portugal&apos;s population structure and fiscal pressure from 2026 to 2100.
            This simulator uses INE and Eurostat baseline data and requires JavaScript to run.
          </p>
        </section>
      </noscript>
      <App {...initialView} />
    </>
  );
}
