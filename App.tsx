'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import dynamic from 'next/dynamic';
import { ChevronRight, Info, RefreshCw, X, GitFork, SlidersHorizontal } from 'lucide-react';
import { YearData, SimulationParams, ScenarioType, ProductivityChoice, DEFAULT_SCENARIO, SCENARIO_PRESETS, START_YEAR, END_YEAR, MAX_PRODUCTIVITY_GROWTH } from './types';
import { breakEvenRate, comparisonYear, productivityImpact, type GrowthTarget } from './utils/productivity';
import { ImpactShortcut, ProductivityControls } from './components/LivingStandards';
import { initGoogleAnalytics, trackEvent, trackPageView } from './utils/analytics';
import PyramidChart from './components/PyramidChart';
import TrendChart from './components/TrendChart';
import { formatRetirementAge } from './utils/ageBands';
import Timeline from './components/Timeline';
import icon from './app/pyramid.png';
import AdvancedSettings from './components/AdvancedSettings';

const EconomicMetrics = dynamic(() => import('./components/EconomicMetrics'), { ssr: false });
const AboutPanel = dynamic(() => import('./components/AboutPanel'), { ssr: false });

let hasTrackedInitialPageView = false;

const cloneParams = (source: SimulationParams): SimulationParams => ({
  ...source,
  mortalityImprovement: { ...source.mortalityImprovement },
  retirementAgePath: source.retirementAgePath?.map((keyframe) => ({
    ...keyframe,
  })),
});

interface AppProps {
  initialData: YearData;
  initialImpact: ReturnType<typeof productivityImpact>;
  initialGrowth: GrowthTarget;
}

const App: React.FC<AppProps> = ({ initialData, initialImpact, initialGrowth }) => {
  // --- State ---
  const [currentYear, setCurrentYear] = useState(START_YEAR);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedScenario, setSelectedScenario] = useState<ScenarioType>(DEFAULT_SCENARIO);
  const [params, setParams] = useState<SimulationParams>(() => cloneParams(SCENARIO_PRESETS[DEFAULT_SCENARIO].params));
  const [showAdvancedControls, setShowAdvancedControls] = useState(false);
  const about = useRef<HTMLDialogElement>(null);
  const trendChartRef = useRef<HTMLDivElement | null>(null);
  const [outcomeIndex, setOutcomeIndex] = useState(0);
  const [growth, setGrowth] = useState<ProductivityChoice>('historical');
  const [shouldRenderTrendChart, setShouldRenderTrendChart] = useState(false);
  const [showIndicators, setShowIndicators] = useState(false);
  const [simulation, setSimulation] = useState<typeof import('./utils/simulation')>();
  const [simulationLoadFailed, setSimulationLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;

    import('./utils/simulation').then(
      (module) => { if (active) setSimulation(module); },
      () => { if (active) setSimulationLoadFailed(true); },
    );

    return () => { active = false; };
  }, []);

  const targetYear = comparisonYear(currentYear);
  const projectionEnd = shouldRenderTrendChart || currentYear !== START_YEAR || isPlaying
    ? END_YEAR : targetYear;

  // Employment and the minimum rate are independent of productivity. In
  // break-even mode, reuse the zero-growth path as the timeline moves.
  const projection = useMemo(() => {
    return simulation?.runSimulation(START_YEAR, projectionEnd, {
      ...params, productivityGrowthRate: growth === 'break-even' ? 0 : growth,
    });
  }, [simulation, projectionEnd, params, growth]);
  const required = growth === 'break-even'
    ? breakEvenRate(projection?.find(row => row.year === targetYear))
    : null;
  const simulationData = useMemo(() => {
    if (!required || required > MAX_PRODUCTIVITY_GROWTH) return projection;
    return simulation?.runSimulation(START_YEAR, END_YEAR, { ...params, productivityGrowthRate: required });
  }, [simulation, projection, params, required]);

  const currentData = simulationData?.find(d => d.year === currentYear) ?? simulationData?.[0] ?? initialData;
  const target = simulationData?.find(row => row.year === targetYear);
  const chartHistory = shouldRenderTrendChart ? simulationData : undefined;
  const change = currentData.changeSincePreviousYear;

  // --- Handlers ---
  const togglePlay = () => {
    if (!isPlaying && currentYear === END_YEAR) setCurrentYear(START_YEAR);
    setIsPlaying((previousState) => {
      const nextState = !previousState;
      trackEvent(nextState ? 'simulation_play' : 'simulation_pause', {
        current_year: currentYear,
        scenario: selectedScenario,
      });
      return nextState;
    });
  };

  const reset = () => {
    trackEvent('simulation_reset', {
      current_year: currentYear,
      scenario: selectedScenario,
    });
    setIsPlaying(false);
    setCurrentYear(START_YEAR);
    setSelectedScenario(DEFAULT_SCENARIO);
    setParams(cloneParams(SCENARIO_PRESETS[DEFAULT_SCENARIO].params));
    setShowAdvancedControls(false);
    setOutcomeIndex(0);
    setGrowth('historical');
  };

  // Handle scenario selection
  const handleScenarioChange = (scenario: ScenarioType) => {
    if (scenario !== selectedScenario) {
      trackEvent('scenario_change', { scenario });
    }

    setSelectedScenario(scenario);
    if (scenario !== 'custom') {
      setParams(previous => ({
        ...cloneParams(SCENARIO_PRESETS[scenario].params),
        useIneUpdates: previous.useIneUpdates,
      }));
    }
  };

  // Entering Custom only unlocks the controls. Keep every unedited annual path.
  const handleParamChange = <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => {
    setSelectedScenario('custom');
    setParams(previous => {
      const updated = { ...previous, [key]: value };
      if (key === 'retirementAge') updated.retirementAgePath = undefined;
      if (key === 'netMigration') {
        updated.initialNetMigration = undefined;
        updated.migrationConvergenceYear = undefined;
      }
      const component = key === 'fertilityRate' ? 'fertility'
        : key === 'netMigration' ? 'migration'
        : key === 'mortalityImprovement' ? 'mortality'
        : undefined;
      if (component) updated.projectionProfile = { ...previous.projectionProfile, [component]: undefined };
      return updated;
    });
  };

  // Animation Loop
  useEffect(() => {
    initGoogleAnalytics();

    if (hasTrackedInitialPageView) {
      return;
    }

    trackPageView();
    hasTrackedInitialPageView = true;
  }, []);

  useEffect(() => {
    let interval: number;
    if (isPlaying) {
      interval = window.setInterval(() => {
        setCurrentYear(prev => {
          if (prev >= END_YEAR) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 200); // 200ms per year
    }
    return () => clearInterval(interval);
  }, [isPlaying]);

  useEffect(() => {
    const element = trendChartRef.current;
    if (!element) {
      return;
    }

    if (!('IntersectionObserver' in window)) {
      setShouldRenderTrendChart(true);
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setShouldRenderTrendChart(true);
        observer.disconnect();
      }
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const retirementAge = currentData.assumptions.retirementAge;
  const toggleSettings = () => {
    setShowAdvancedControls(!showAdvancedControls);
    trackEvent('advanced_controls_toggle', { expanded: !showAdvancedControls });
  };

  return (
    <main className="simulator">
      <section className="stage" aria-label="Demographic impact simulator">
        <header className="masthead">
          <h1><img src={icon.src} alt="" width={90} height={84} />Portugal 2100</h1>
          <div className="flex items-center gap-3">
            {(currentYear !== START_YEAR || selectedScenario !== DEFAULT_SCENARIO || !params.useIneUpdates || growth !== 'historical') && (
              <button className="round" title="Reset to 2026 Baseline" onClick={reset}>
                <RefreshCw />
              </button>
            )}
            <button className="round" title="About this simulation" onClick={() => about.current?.showModal()}>
              <Info strokeWidth={2.5} />
            </button>
          </div>
        </header>
        <div className="workspace">
          <fieldset className="inspector" disabled={!simulation} aria-label="Simulation parameters">
            <div className="population">
              <h2>Population</h2>
              <strong>{Math.round(currentData.totalPopulation).toLocaleString('en-US')}</strong>
              <p>Median age <b>{currentData.medianAge.toFixed(1)} years</b></p>
            </div>

            <div className="productivity glass">
              <ImpactShortcut year={targetYear} base={initialData.economic.realGdpPerCapita}
                impact={target ? productivityImpact(initialData, target) : initialImpact}
                onClick={() => {
                  setOutcomeIndex(0);
                  trendChartRef.current?.scrollIntoView();
                }} />
              <ProductivityControls target={target ?? initialGrowth} growth={growth} onGrowthChange={setGrowth} />
            </div>

            <div className="scenarios">
              <h2>Scenario</h2>
              <button className="more" title="More settings" onClick={toggleSettings} aria-label="More settings"
                aria-expanded={showAdvancedControls} aria-controls="advanced-controls">
                <span>More settings</span>
                <ChevronRight className={showAdvancedControls ? 'rotate-90' : ''} />
                <SlidersHorizontal />
              </button>
              <div className="segments" role="group" aria-label="Projection scenario">
                {(['low', 'medium', 'high', 'custom'] as const).map(scenario => (
                  <button key={scenario} onClick={() => handleScenarioChange(scenario)}
                    title={scenario === 'custom' ? 'Edit assumptions in More settings' : SCENARIO_PRESETS[scenario].description}
                    aria-pressed={selectedScenario === scenario}>
                    {scenario === 'custom' ? 'Custom' : SCENARIO_PRESETS[scenario].name}
                  </button>
                ))}
              </div>
            </div>

            <div className="retirement">
              <label className="setting-title" htmlFor="retirement">
                <span>Retirement age <small>{params.retirementAgePath ? currentYear : 'Fixed'}</small></span>
                <b>{formatRetirementAge(retirementAge)}</b>
              </label>
              <input id="retirement" className="slider" type="range" min={60} max={75} step={1 / 12}
                aria-label="Retirement age" aria-valuetext={formatRetirementAge(retirementAge)}
                value={retirementAge}
                style={{ backgroundSize: `${100 * (retirementAge - 60) / 15}% 100%` }}
                title={params.retirementAgePath ? 'Editing replaces the current-law path with a fixed age' : 'Fixed for all projected years'}
                onChange={e => handleParamChange('retirementAge', Number(e.target.value))} />
            </div>

            <div id="advanced-controls" hidden={!showAdvancedControls}>
              {showAdvancedControls && (
                <AdvancedSettings params={params} data={currentData} scenario={selectedScenario}
                  onIneChange={useIneUpdates => setParams(previous => ({ ...previous, useIneUpdates }))}
                  onChange={handleParamChange} />
              )}
            </div>
          </fieldset>
          <PyramidChart data={currentData} />
        </div>
        {!simulation && (simulationLoadFailed
          ? <p role="alert">The projection data could not load. <a className="underline" href="/">Reload the page</a></p>
          : <p className="sr-only" role="status">Loading simulation</p>)}
      </section>

      <Timeline year={currentYear} playing={isPlaying} disabled={!simulation} toggle={togglePlay}
        seek={year => { setIsPlaying(false); setCurrentYear(year); }} />

      <section className="details" aria-label="Detailed projections">
        <div className="glass trend" ref={trendChartRef}>
          <TrendChart fullHistory={chartHistory} current={currentData} opening={initialData}
            selectedIndex={outcomeIndex} onSelect={setOutcomeIndex}
            growth={growth} />
        </div>
        <details className="indicators" onToggle={event => {
          if (event.currentTarget.open) setShowIndicators(true);
        }}>
          <summary>
            Population &amp; economy · {currentYear}
            <ChevronRight size={18} />
          </summary>
          <p>
            {change
              ? `${currentYear - 1} · ${change.births.toLocaleString('en-US')} births, ${change.deaths.toLocaleString('en-US')} deaths, ${change.netMigration.toLocaleString('en-US', { signDisplay: 'exceptZero' })} net migration.`
              : 'The opening population uses INE’s revised estimate for 31 December 2025.'}
            {' '}{currentYear === START_YEAR ? 'Economic figures use 2025 accounts.' : 'Annual estimates in 2025 euros.'}
          </p>
          {showIndicators && <EconomicMetrics metrics={currentData.economic} />}
        </details>
      </section>

      <footer>
        <span>INE · EUROPOP2025 · Model v3.0</span>
        <a className="link" href="https://github.com/tsilva/demosim" target="_blank" rel="noreferrer">
          <GitFork size={16} /> Source on GitHub
        </a>
      </footer>

      <dialog ref={about} className="about glass" aria-labelledby="about-title">
        <div className="section-heading">
          <h2 id="about-title">About this simulation</h2>
          <button className="round" aria-label="Close" onClick={() => about.current?.close()}><X /></button>
        </div>
        <AboutPanel />
      </dialog>
    </main>
  );
};

export default App;
