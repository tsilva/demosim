import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface Props {
  data: { year: number; value: number | null; noGrowth: number | null }[];
  currentYear: number;
  width: number;
  height: number;
  stroke: string;
  formatter: (value: number, key: string) => [string, string];
  showZeroLine?: boolean;
  benchmark?: number;
  compareGrowth?: boolean;
}

export default function TrendPlot({
  data, currentYear, width, height, stroke, formatter, showZeroLine, benchmark, compareGrowth,
}: Props) {
  const focus = benchmark !== undefined ? data.find(row => row.year === currentYear) : undefined;
  const tickStep = width < 550 ? 20 : 10;
  const ticks = data.filter(({ year }, index) => index === 0 || (year >= 2040 && year % tickStep === 0));

  return (
    <LineChart
      width={width}
      height={height}
      data={data}
      margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
    >
      <CartesianGrid stroke="#e5ebf2" vertical={false} />
      <XAxis
        dataKey="year"
        axisLine={false}
        tickLine={false}
        tick={{ fill: '#64748b', fontSize: 12 }}
        ticks={ticks.map(d => d.year)}
        interval="preserveStartEnd"
      />
      <YAxis tick={{ fill: '#64748b', fontSize: 12 }} domain={['auto', 'auto']}
        axisLine={false} tickLine={false} width={width < 400 ? 48 : 60}
        tickFormatter={benchmark ? value => `€${value / 1000}k` : undefined} />
      <Tooltip
        position={width < 400 ? { x: 8 } : undefined}
        contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e5ebf2', borderRadius: 10, fontSize: 13, color: '#0f172a' }}
        labelStyle={{ color: '#475569' }}
        formatter={formatter}
      />
      <ReferenceLine x={currentYear} stroke="#005feb" strokeDasharray="3 3" />
      {benchmark !== undefined && (
        <ReferenceLine y={benchmark} ifOverflow="extendDomain" stroke="#51627e" strokeDasharray="6 4" strokeWidth={1.5} />
      )}
      {showZeroLine && <ReferenceLine y={0} stroke="#ef4444" strokeWidth={2} />}
      {compareGrowth && (
        <Line type="linear" dataKey="noGrowth" stroke="#c03c65" strokeWidth={3}
          dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
      )}
      <Line
        type={benchmark ? 'linear' : 'monotone'}
        dataKey="value"
        stroke={stroke}
        strokeWidth={3}
        dot={false}
        activeDot={{ r: 6, fill: stroke }}
        isAnimationActive={false}
      />
      {compareGrowth && focus?.noGrowth != null && (
        <ReferenceDot x={currentYear} y={focus.noGrowth} r={5} fill="#c03c65" stroke="#fff" strokeWidth={2} />
      )}
      {focus?.value != null && (
        <ReferenceDot x={currentYear} y={focus.value} r={5} fill={stroke} stroke="#fff" strokeWidth={2} />
      )}
    </LineChart>
  );
}
