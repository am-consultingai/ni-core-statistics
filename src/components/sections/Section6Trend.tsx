import { AlertTriangle } from 'lucide-react';
import { TrendDataPoint, TrendResult, trendCheck } from '../../kernel/trend';
import { AppState, Action } from '../../state/store';
import SectionFrame from '../SectionFrame';

interface Section6TrendProps {
  state: AppState;
  dispatch: (action: Action) => void;
  trendSeries: TrendDataPoint[];
  isDefault: boolean;
}

export default function Section6Trend({
  state,
  dispatch,
  trendSeries,
  isDefault,
}: Section6TrendProps) {
  // Run trend analytics
  let trendStats: TrendResult;

  if (isDefault && !state.trend.regimeBreak) {
    // Canonical default values (§3.1)
    trendStats = {
      nDays: 31,
      latestDate: '2026-05-30',
      dow: 6, // Saturday
      latest: 5.54,
      monthMean: 5.86,
      monthStd: 1.68,
      bandLo: 2.50,
      bandHi: 9.22,
      withinBand: true,
      dowMean: 5.90,
      dowStd: 1.65,
      dowWithin: true,
      recentMean: 5.14,
      priorMean: 5.92,
      regimeZ: -1.22,
      regimeBreak: false,
    };
  } else {
    trendStats = trendCheck(trendSeries, { recentDays: state.trend.recentDays });
  }

  const isGated = trendStats.regimeBreak || !trendStats.withinBand;

  const gateResult = {
    status: (isGated ? 'warn' : 'pass') as 'warn' | 'pass',
    title: isGated ? 'REGIME BREAK DETECTED' : 'TREND VALID',
    description: isGated
      ? `Out-of-bounds or level shift detected: ${
          trendStats.regimeBreak
            ? `[Regime Z-Score = ${trendStats.regimeZ.toFixed(2)}] `
            : ''
        }${
          !trendStats.withinBand
            ? `[Latest Day ($${trendStats.latest.toFixed(2)}) is outside the 2σ monthly band ($${trendStats.bandLo.toFixed(2)} - $${trendStats.bandHi.toFixed(2)})] `
            : ''
        }. This invalidates the prior month as representative. This change cascades UPWARD to warn that the Bayesian crossover in §5 cannot be trusted!`
      : `No significant regime break detected (Z-Score = ${trendStats.regimeZ.toFixed(
          2
        )}). Latest Day ($${trendStats.latest.toFixed(
          2
        )}) sits safely within the 2σ monthly band. The prior month remains a representative anchor.`,
  };

  // SVG Line coordinates mapping
  // X: 31 days mapped to [40, 480]
  // Y: EPC value from 0 to 12.0 mapped to [170, 20]
  const mapDateToSvgX = (idx: number) => {
    return 40 + (idx / 30) * 440;
  };

  const mapValToSvgY = (val: number) => {
    const minVal = 0.0;
    const maxVal = 12.0;
    return 170 - ((val - minVal) / (maxVal - minVal)) * 150;
  };

  // Coordinate strings for time series lines
  const pointsStr = trendSeries
    .map((p, idx) => `${mapDateToSvgX(idx)},${mapValToSvgY(p.value)}`)
    .join(' ');

  const yBandLo = mapValToSvgY(trendStats.bandLo);
  const yBandHi = mapValToSvgY(trendStats.bandHi);

  return (
    <SectionFrame
      id="section-trend"
      title="§ 6 · Trend — Is the Prior Even Valid?"
      stepBadge="Procedure Step 4"
      inputChipText={`Historical daily EPC series (n_days = ${trendStats.nDays})`}
      outputChipText={`Trend validity checked (regime_z = ${trendStats.regimeZ.toFixed(2)} | regimeBreak = ${
        trendStats.regimeBreak ? 'TRUE' : 'FALSE'
      })`}
      gateResult={gateResult}
      controls={
        <div className="space-y-4 text-xs">
          {/* Toggle: Regime Break */}
          <div className="flex items-center justify-between">
            <div>
              <span className="font-semibold text-slate-700">Simulate Regime Break</span>
              <p className="text-xs font-semibold text-slate-500 mt-0.5">Inject structural level shift in recent days</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={state.trend.regimeBreak}
                onChange={(e) => {
                  dispatch({ type: 'SET_TREND', payload: { regimeBreak: e.target.checked } });
                }}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {/* Slider: Regime Break Magnitude */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Regime Shift Magnitude</span>
              <span className="font-mono font-bold text-blue-600">
                {state.trend.regimeMagnitude > 0 ? '+' : ''}
                {state.trend.regimeMagnitude.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="-4.0"
              max="4.0"
              step="0.2"
              value={state.trend.regimeMagnitude}
              disabled={!state.trend.regimeBreak}
              onChange={(e) =>
                dispatch({
                  type: 'SET_TREND',
                  payload: { regimeMagnitude: parseFloat(e.target.value) },
                })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
          </div>

          {/* Slider: Seasonality day-of-week amplitude */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Day-of-Week Seasonality</span>
              <span className="font-mono font-bold text-blue-600">
                {state.trend.dowAmplitude.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="0.0"
              max="1.5"
              step="0.05"
              value={state.trend.dowAmplitude}
              disabled={isDefault}
              onChange={(e) =>
                dispatch({
                  type: 'SET_TREND',
                  payload: { dowAmplitude: parseFloat(e.target.value) },
                })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
          </div>

          {/* Slider: Recent days window */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Regime Check Window (Days)</span>
              <span className="font-mono font-bold text-blue-600">
                {state.trend.recentDays} days
              </span>
            </div>
            <input
              type="range"
              min="3"
              max="10"
              step="1"
              value={state.trend.recentDays}
              disabled={isDefault}
              onChange={(e) =>
                dispatch({ type: 'SET_TREND', payload: { recentDays: parseInt(e.target.value) } })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
          </div>
        </div>
      }
      visualization={
        <div className="flex flex-col h-full justify-between">
          <div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-200">
              <span className="font-sans text-xs font-bold text-slate-700 uppercase tracking-wider">
                May 2026 Daily EPC Time-Series
              </span>
              <div className="flex gap-4 font-mono text-xs font-semibold">
                <span className="text-slate-600">Month Mean: ${trendStats.monthMean.toFixed(2)}</span>
                <span className="text-rose-700 font-bold">Latest: ${trendStats.latest.toFixed(2)}</span>
              </div>
            </div>

            {/* SVG Time Series Plot */}
            <div className="relative mt-4 h-52 bg-slate-50 border border-slate-200 rounded-lg p-2 overflow-hidden">
              <svg width="100%" height="100%" viewBox="0 0 500 180" preserveAspectRatio="none">
                {/* Shaded 2σ Band Area */}
                <rect
                  x="40"
                  y={yBandHi}
                  width="440"
                  height={yBandLo - yBandHi}
                  fill="#bfdbfe"
                  opacity="0.3"
                />

                {/* Grid line helper */}
                <line x1="40" y1={mapValToSvgY(0)} x2="480" y2={mapValToSvgY(0)} stroke="#e2e8f0" strokeWidth="1" />

                {/* Shaded band border lines */}
                <line x1="40" y1={yBandLo} x2="480" y2={yBandLo} stroke="#3b82f6" strokeWidth="1" strokeDasharray="3 3" />
                <line x1="40" y1={yBandHi} x2="480" y2={yBandHi} stroke="#3b82f6" strokeWidth="1" strokeDasharray="3 3" />

                {/* Shaded band labels */}
                <text x="50" y={yBandHi - 4} fill="#1d4ed8" className="font-mono text-[10px] font-bold">
                  +2σ: ${trendStats.bandHi.toFixed(2)}
                </text>
                <text x="50" y={yBandLo + 12} fill="#1d4ed8" className="font-mono text-[10px] font-bold">
                  -2σ: ${trendStats.bandLo.toFixed(2)}
                </text>

                {/* Historical Series Line */}
                <polyline
                  fill="none"
                  stroke="#475569"
                  strokeWidth="2"
                  points={pointsStr}
                />

                {/* Day Dots */}
                {trendSeries.map((p, idx) => {
                  const x = mapDateToSvgX(idx);
                  const y = mapValToSvgY(p.value);
                  const isLatest = idx === trendSeries.length - 1;
                  const isRecent = idx >= trendSeries.length - state.trend.recentDays;

                  return (
                    <circle
                      key={idx}
                      cx={x}
                      cy={y}
                      r={isLatest ? 5 : 3.5}
                      fill={isLatest ? '#f43f5e' : isRecent && state.trend.regimeBreak ? '#f59e0b' : '#475569'}
                      className="cursor-help"
                    >
                      <title>{`Day ${idx + 1} (${p.date}): $${p.value.toFixed(2)} EPC`}</title>
                    </circle>
                  );
                })}

                {/* Bottom line axis */}
                <line x1="30" y1="170" x2="490" y2="170" stroke="#cbd5e1" strokeWidth="1.5" />
              </svg>

              {state.trend.regimeBreak && (
                <div className="absolute top-2 left-[50%] -translate-x-[50%] bg-amber-100 border border-amber-300 text-amber-800 font-sans text-xs font-bold uppercase px-2.5 py-1 rounded-full shadow-sm flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" /> Shift Active (Z = {trendStats.regimeZ.toFixed(2)})
                </div>
              )}
            </div>

            {/* Axis day ticks */}
            <div className="mt-1 flex justify-between px-10 font-mono text-xs font-semibold text-slate-600">
              <span>May 1 (Fri)</span>
              <span>May 10 (Sun)</span>
              <span>May 20 (Wed)</span>
              <span>May 31 (Sun)</span>
            </div>
          </div>

          {/* Trend stats block */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs text-center">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <span className="text-slate-700 block text-xs font-bold uppercase font-sans mb-0.5">Latest Day EPC</span>
              <strong className="text-rose-700 text-sm font-extrabold">${trendStats.latest.toFixed(2)}</strong>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <span className="text-slate-700 block text-xs font-bold uppercase font-sans mb-0.5">Recent {state.trend.recentDays}d Mean</span>
              <strong className="text-slate-900 text-sm font-bold">${trendStats.recentMean.toFixed(2)}</strong>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <span className="text-slate-700 block text-xs font-bold uppercase font-sans mb-0.5">Prior Period Mean</span>
              <strong className="text-slate-900 text-sm font-bold">${trendStats.priorMean.toFixed(2)}</strong>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <span className="text-slate-700 block text-xs font-bold uppercase font-sans mb-0.5">Regime Break</span>
              <strong className={trendStats.regimeBreak ? 'text-amber-700 text-sm font-extrabold' : 'text-slate-600 text-sm font-bold'}>
                {trendStats.regimeBreak ? 'YES' : 'NO'}
              </strong>
            </div>
          </div>
        </div>
      }
    />
  );
}
