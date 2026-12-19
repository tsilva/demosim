import { useState, type CSSProperties } from 'react';
import { ListFilter } from 'lucide-react';
import type { YearData } from '../types';
import { ageCategory, formatRetirementAge, groupByAge, markerPosition, type AgeInterval } from '../utils/ageBands';
import InfoTooltip from './InfoTooltip';

const count = (n: number) => Math.round(n).toLocaleString('en-US');

export default function PyramidChart({ data }: { data: YearData }) {
  const [interval, setAgeInterval] = useState<AgeInterval>(5);
  const [guides, setGuides] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const groups = groupByAge(data.population, interval);
  const max = Math.max(1, ...groups.flatMap(({ male, female }) => [male, female]));
  const retirement = data.assumptions.retirementAge;
  const single = interval === 1;

  return (
    <figure className="bands" aria-label={`Population by age and sex in ${data.year}`}>
      <figcaption className="legend">
        <span className="sex-key">Male</span>
        <div className="age-options">
          <div className="segments" role="group" aria-label="Age grouping">
            {([5, 1] as const).map(size => (
              <button key={size} aria-pressed={interval === size}
                onClick={() => { setActive(null); setAgeInterval(size); }}>
                {size === 5 ? '5 years' : '1 year'}
              </button>
            ))}
          </div>
          <button className="guide-toggle" aria-pressed={guides}
            title="Show age 15, median age and retirement age"
            onClick={() => setGuides(!guides)}>
            <ListFilter size={16} /> Guides
          </button>
        </div>
        <span className="sex-key">Female</span>
      </figcaption>
      <div className={`band-rows ${single ? 'individual' : ''}`}
        onPointerLeave={event => { if (event.pointerType === 'mouse') setActive(null); }}>
        {groups.map(({ label, male, female }, i) => {
          const age = 100 - i * interval;
          const category = ageCategory(age, interval, retirement);
          const title = `${single || age === 100 ? 'Age' : 'Ages'} ${label}`;

          return (
            <button key={label} type="button" className="band"
              tabIndex={i === (active ?? 0) ? 0 : -1}
              aria-label={`${title}, ${count(male + female)} people, ${count(male)} male, ${count(female)} female, ${category}`}
              style={{ '--age': age } as CSSProperties}
              onPointerEnter={event => { if (event.pointerType === 'mouse') setActive(i); }}
              onClick={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onKeyDown={event => {
                if (event.key === 'Escape') setActive(null);
                if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                  event.preventDefault();
                  const next = event.key === 'ArrowUp' ? event.currentTarget.previousElementSibling : event.currentTarget.nextElementSibling;
                  if (next instanceof HTMLButtonElement) next.focus();
                }
              }}
            >
              <span className="male" style={{ width: `${100 * male / max}%` }} />
              <span className="age-label" data-category={category}>{age % 5 === 0 && label}</span>
              <span className="female" style={{ width: `${100 * female / max}%` }} />
              {active === i && (
                <span className="band-tip" style={age > 55 ? { top: '115%' } : { bottom: '115%' }}>
                  <strong>{title} · {count(male + female)}</strong>
                  Male {count(male)} · Female {count(female)}
                  <span className="block text-slate-600">{category}</span>
                </span>
              )}
            </button>
          );
        })}
        {guides && (
          <>
            <div className="guide retirement-line" style={{ top: `${markerPosition(retirement, interval)}%` }}>
              <span>Retirement {formatRetirementAge(retirement)}</span>
            </div>
            <div className="guide median-line" style={{ top: `${markerPosition(data.medianAge, interval)}%` }}>
              <span>Median {data.medianAge.toFixed(1)}</span>
            </div>
            <div className="guide youth-line" style={{ top: `${markerPosition(15, interval)}%` }}>
              <span>Age 15</span>
            </div>
          </>
        )}
      </div>
      {guides && (
        <div className="age-key">
          <span data-category="Youth">Youth</span>
          <span data-category="Working age">Working age</span>
          <span data-category="Retirement age">Retirement age</span>
          <InfoTooltip content="Youth covers ages 0–14. Working age runs from 15 up to the selected retirement age. These boundaries describe age groups, regardless of employment or pension status." />
        </div>
      )}
    </figure>
  );
}
