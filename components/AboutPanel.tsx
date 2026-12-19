import React from 'react';
import { Database, Calculator, AlertTriangle } from 'lucide-react';

const AboutPanel: React.FC = () => {
  return (
    <>
      <div className="grid gap-5 text-sm sm:gap-6 md:grid-cols-3">
        {/* Data Sources */}
        <div>
          <div className="flex items-center gap-2 text-emerald-700 font-medium mb-3">
            <Database size={16} />
            Data Sources
          </div>
          <ul className="space-y-2 text-slate-600 text-sm">
            <li>
              <span className="text-slate-800">Population:</span> <a className="underline" href="https://dados.gov.pt/pt/datasets/687081ab8c1cd0da86632f8b">INE counts by age and sex</a> for 31 December 2025 (11,424,031)
            </li>
            <li>
              <span className="text-slate-800">Mortality:</span> Survival by age and sex derived from EUROPOP2025 populations and migration
            </li>
            <li>
              <span className="text-slate-800">Fertility:</span> EUROPOP2025 annual age patterns
            </li>
            <li>
              <span className="text-slate-800">Migration:</span> INE’s <a className="underline" href="https://ine.pt/xportal/xmain?xpid=INE&xpgid=ine_destaques&DESTAQUESdest_boui=771930426&DESTAQUESmodo=2">2025 estimates</a> and EUROPOP2025 age and sex profiles
            </li>
            <li>
              <span className="text-slate-800">Retirement:</span> Enacted ages for 2026–27, a <a className="underline" href="https://www.rtp.pt/noticias/economia/idade-da-reforma-deve-subir-para-67-anos-em-2028_n1782033">provisional estimate of 67 in 2028</a> held through 2030, then the EC current-policy path to 2070
            </li>
            <li>
              <span className="text-slate-800">Fiscal:</span> CFP 2025 SS execution and public pension spending
            </li>
            <li>
              <span className="text-slate-800">Healthcare:</span> Eurostat SHA 2025 provisional totals + EC Ageing Report
            </li>
          </ul>
        </div>

        {/* Methodology */}
        <div>
          <div className="flex items-center gap-2 text-cyan-800 font-medium mb-3">
            <Calculator size={16} />
            Methodology
          </div>
          <ul className="space-y-2 text-slate-600 text-sm">
            <li>
              <span className="text-slate-800">Model:</span> Cohort-component projection (UN/Eurostat standard)
            </li>
            <li>
              <span className="text-slate-800">Central path:</span> INE’s <a className="underline" href="https://ine.pt/xportal/xmain?xpid=INE&xpgid=ine_destaques&DESTAQUESdest_boui=770289475&DESTAQUESmodo=2">preliminary resident counts</a> cover births through October and deaths through November 2026. We estimate the missing months using the same months of 2025.
            </li>
            <li>
              <span className="text-slate-800">Longer term:</span> Central returns to <a className="underline" href="https://ec.europa.eu/eurostat/statistics-explained/index.php?title=Population_projections_in_the_EU_-_methodology">Eurostat’s baseline assumptions</a> for mortality in 2027 and fertility in 2034. From 2027, DemoSim also uses the projected numbers approaching ages 65 and 20 to estimate net migration.
            </li>
            <li>
              <span className="text-slate-800">SS Balance:</span> Effective revenue minus effective expenditure
            </li>
            <li>
              <span className="text-slate-800">Fiscal pressure:</span> Public pensions + public healthcare as % of GDP
            </li>
            <li>
              <span className="text-slate-800">Currency:</span> Monetary outputs in constant 2025 EUR
            </li>
            <li>
              Real GDP per person equals output per worker times the share of residents who work.
              Historical Portugal assumes the annual pace of <a className="underline" href="https://ec.europa.eu/eurostat/databrowser/view/nama_10_lp_ulc/default/table?lang=en">Eurostat’s real output per worker</a> from 2005 to 2025 continues (about 0.68% per year, 2025 provisional).
              The EC baseline varies from 1.2% to 2%. The slider sets a fixed annual rate.
              The minimum keeps output per person at or above the Central opening level every year from 2027 through the comparison year.
            </li>
            <li>
              <span className="text-slate-800">Age 100+:</span> Eurostat-compatible open cohort
            </li>
          </ul>
        </div>

        {/* Limitations */}
        <div>
          <div className="flex items-center gap-2 text-amber-800 font-medium mb-3">
            <AlertTriangle size={16} />
            Limitations
          </div>
          <ul className="space-y-2 text-slate-600 text-sm">
            <li>These are conditional projections. Low and High illustrate alternatives and have no probability bounds.</li>
            <li>GDP per person measures average production. Household income, living costs and inequality can follow different paths.</li>
            <li>Migration is especially uncertain. Central assumes a net inflow of 76,673 in 2026. By 2031, the difference between the two age groups gets half the weight in the estimate, subject to a cap. It cannot predict changes in migration policy.</li>
            <li>No modeling of policy changes, economic shocks, or pandemics</li>
            <li>Everyone aged 100 or older shares a single survival rate per sex.</li>
            <li>The 2026 opening uses 2025 economic data. Future balances are estimates. After 2070, the model adjusts the last EC spending shares for each scenario’s demographics.</li>
            <li>Healthcare sensitivity uses the EC EU14 age/sex cost profile, which includes Portugal but is not Portugal-specific</li>
          </ul>
        </div>
      </div>

      <p className="mt-4 pt-4 border-t border-slate-200 text-sm text-slate-600 text-center">
        This simulation is for educational purposes. Real demographic outcomes depend on policy decisions,
        economic conditions, and events not captured in this model.
      </p>
    </>
  );
};

export default AboutPanel;
