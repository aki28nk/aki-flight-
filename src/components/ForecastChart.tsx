import { useMemo, type CSSProperties } from 'react';
import type { ForecastDay } from '../services/fares/types';
import { formatINR } from '../utils/format';
import { formatDayMonth, formatDayMonthUpper, fromISODate } from '../utils/dates';

interface ForecastChartProps {
  days: ForecastDay[];
  activeDate: string;
  onActiveDateChange: (date: string) => void;
}

const W = 340;
const H = 194;
const LEFT = 8;
const RIGHT = 8;
const BASELINE_Y = 154;
const DOT_RADIUS = 2.65;
const DOT_STEP = 8;
const MIN_DOTS = 6;
const MAX_DOTS = 12;
const CALLOUT_TOP = 8;

function dotCountFor(price: number, min: number, max: number): number {
  if (max <= min) return MIN_DOTS;
  const normalized = (price - min) / (max - min);
  return Math.round(MIN_DOTS + normalized * (MAX_DOTS - MIN_DOTS));
}

function monthLabel(iso: string): string {
  return formatDayMonth(iso).split(' ')[1] ?? '';
}

export function ForecastChart({ days, activeDate, onActiveDateChange }: ForecastChartProps) {
  const model = useMemo(() => {
    const prices = days.map((day) => day.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const colWidth = (W - LEFT - RIGHT) / days.length;
    const bars = days.map((day, index) => {
      const count = dotCountFor(day.price, min, max);
      const cx = LEFT + (index + 0.5) * colWidth;
      const bottomCenter = BASELINE_Y - DOT_RADIUS;
      const topCenter = bottomCenter - (count - 1) * DOT_STEP;
      const topEdge = topCenter - DOT_RADIUS;
      return { day, index, count, cx, topCenter, topEdge };
    });
    const cheapestIndex = Math.max(
      0,
      days.findIndex((day) => day.isCheapest),
    );
    const cheapest = bars[cheapestIndex] ?? bars[0];
    const trendPath = bars
      .map((bar, index) => `${index === 0 ? 'M' : 'L'} ${bar.cx.toFixed(1)} ${(bar.topEdge - 6).toFixed(1)}`)
      .join(' ');
    const activeBar = bars.find((bar) => bar.day.date === activeDate) ?? cheapest;
    return { bars, colWidth, cheapest, cheapestIndex, trendPath, activeBar, min, max };
  }, [days, activeDate]);

  const { bars, colWidth, cheapest, cheapestIndex, trendPath, activeBar } = model;

  const calloutStyle = {
    '--callout-x': `${((cheapest.cx / W) * 100).toFixed(2)}%`,
  } as CSSProperties;

  return (
    <div className="forecast-chart">
      <div className="forecast-chart__plot" style={calloutStyle}>
        <svg
          className="forecast-chart__svg"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`14-day fare forecast. Cheapest on ${formatDayMonth(cheapest.day.date)} at ${formatINR(cheapest.day.price)}.`}
        >
          <defs>
            <filter id="forecast-white-glow" x="-300%" y="-300%" width="700%" height="700%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="forecast-active-glow" x="-300%" y="-300%" width="700%" height="700%">
              <feGaussianBlur stdDeviation="1.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* hairline baseline */}
          <line x1={LEFT} x2={W - RIGHT} y1={BASELINE_Y + 0.5} y2={BASELINE_Y + 0.5} stroke="#26262A" strokeWidth="1" />

          {/* dotted trendline above the bars */}
          <path
            d={trendPath}
            fill="none"
            stroke="#8E8E93"
            strokeOpacity="0.62"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="0.2 5.6"
          />

          {bars.map((bar) => {
            const isCheapest = bar.index === cheapestIndex;
            const isActive = bar.day.date === activeBar.day.date;
            const isCheapestHovered = isCheapest && isActive;
            const guideX = cheapest.cx;
            return (
              <g key={bar.day.date}>
                {/* vertical dotted guide from the callout to the cheapest bar */}
                {isCheapest && (
                  <>
                    <line
                      x1={guideX}
                      x2={guideX}
                      y1={CALLOUT_TOP + 30}
                      y2={bar.topEdge - 14}
                      stroke="#FFFFFF"
                      strokeOpacity="0.3"
                      strokeWidth="1.2"
                      strokeDasharray="0.2 4.6"
                      strokeLinecap="round"
                    />
                    <rect
                      x={bar.cx - 10}
                      y={bar.topEdge - 8}
                      width="20"
                      height={BASELINE_Y - bar.topEdge + 8}
                      rx="10"
                      fill="#FFFFFF"
                      fillOpacity={isCheapestHovered ? 0.085 : 0.045}
                    />
                  </>
                )}

                {/* dot-matrix bar: one circle per fare step, stacked bottom-up */}
                {Array.from({ length: bar.count }, (_, dotIndex) => {
                  const cy = BASELINE_Y - DOT_RADIUS - dotIndex * DOT_STEP;
                  const isTop = dotIndex === bar.count - 1;
                  let fill = '#3B3B40';
                  let opacity = 1;
                  let filter: string | undefined;

                  if (isCheapest) {
                    fill = '#FFFFFF';
                    filter = isTop ? 'url(#forecast-white-glow)' : undefined;
                    opacity = isActive ? 1 : 0.88;
                  } else if (isActive) {
                    fill = isTop ? '#FFFFFF' : '#B6B6BC';
                    filter = isTop ? 'url(#forecast-active-glow)' : undefined;
                  } else {
                    fill = isTop ? '#5B5B61' : '#35353A';
                    opacity = 0.95;
                  }

                  return <circle key={dotIndex} cx={bar.cx} cy={cy} r={DOT_RADIUS} fill={fill} opacity={opacity} filter={filter} />;
                })}

                {/* trendline anchor */}
                <circle
                  cx={bar.cx}
                  cy={bar.topEdge - 6}
                  r={isCheapest ? 2.3 : 1.7}
                  fill={isCheapest ? '#FFFFFF' : '#0F0F10'}
                  stroke={isCheapest ? '#FFFFFF' : isActive ? '#D1D1D6' : '#77777D'}
                  strokeWidth="1.1"
                />

                {/* x-axis day labels */}
                <text
                  x={bar.cx}
                  y={BASELINE_Y + 21}
                  textAnchor="middle"
                  className={`forecast-chart__day ${isCheapest ? 'is-cheapest' : ''} ${isActive ? 'is-active' : ''}`}
                >
                  {String(fromISODate(bar.day.date).getDate()).padStart(2, '0')}
                </text>
                {isCheapest && <circle cx={bar.cx} cy={BASELINE_Y + 29} r="1.3" fill="#FFFFFF" />}
              </g>
            );
          })}

          {/* month boundary labels */}
          {bars.map((bar, index) => {
            const prev = bars[index - 1];
            const isMonthStart = !prev || monthLabel(prev.day.date) !== monthLabel(bar.day.date);
            if (!isMonthStart) return null;
            return (
              <text key={`month-${bar.day.date}`} x={bar.cx} y={H - 3} textAnchor="middle" className="forecast-chart__month">
                {formatDayMonthUpper(bar.day.date).split(' ')[1]}
              </text>
            );
          })}
        </svg>

        {/* floating callout pill (HTML keeps crisp dot-matrix + tabular mixing) */}
        <div className="forecast-callout" aria-hidden="true">
          <span className="forecast-callout__label">CHEAPEST: {formatDayMonthUpper(cheapest.day.date)}</span>
          <span className="forecast-callout__dash"> - </span>
          <span className="forecast-callout__price">{formatINR(cheapest.day.price)}</span>
        </div>

        {/* Transparent hit targets matching each bar column for touch + keyboard. */}
        <div className="forecast-chart__hits" role="group" aria-label="Choose a forecast day">
          {days.map((day) => {
            const active = day.date === activeBar.day.date;
            return (
              <button
                key={day.date}
                type="button"
                className={`forecast-hit ${active ? 'is-active' : ''}`}
                style={{ width: `${((colWidth / W) * 100).toFixed(3)}%` }}
                aria-label={`${formatDayMonth(day.date)}: ${formatINR(day.price)}${day.isCheapest ? ', cheapest day' : ''}`}
                aria-pressed={active}
                onClick={() => onActiveDateChange(day.date)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
