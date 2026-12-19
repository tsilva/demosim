import { Pause, Play } from 'lucide-react';
import { START_YEAR, END_YEAR } from '../types';

interface Props {
  year: number;
  playing: boolean;
  disabled: boolean;
  toggle: () => void;
  seek: (year: number) => void;
}

const position = (year: number) => `${100 * (year - START_YEAR) / (END_YEAR - START_YEAR)}%`;

export default function Timeline({ year, playing, disabled, toggle, seek }: Props) {
  return (
    <div className="timeline glass">
      <button className="play" disabled={disabled} onClick={toggle}
        title={playing ? 'Pause Simulation' : 'Start Simulation'}>
        {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </button>
      <output aria-live="off">{year}</output>
      <div className="scrubber">
        <input type="range" className="slider" aria-label="Timeline year"
          min={START_YEAR} max={END_YEAR} value={year} disabled={disabled}
          style={{ backgroundSize: position(year) + ' 100%' }}
          onChange={event => seek(Number(event.target.value))} />
        <div className="ticks">
          {[2040, 2060, 2080, END_YEAR].map(tick => (
            <button key={tick} disabled={disabled} style={{ left: position(tick) }}
              onClick={() => seek(tick)}>{tick}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
