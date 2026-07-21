import { AlertTriangle } from 'lucide-react';
import { TrendDataPoint, TrendResult, trendCheck } from '../../kernel/trend';
import { AppState, Action } from '../../state/store';
import SectionFrame from '../SectionFrame';

interface Section6TrendProps {
  state: AppState;
  dispatch: (action: Action) => void;
  trendSeries: TrendDataPoint[];
  isDefault: boolean;
  variant?: 'page' | 'explore';
  onExplore?: () => void;
}

export default function Section6Trend({
  state,
  dispatch,
  trendSeries,
  isDefault,
  variant = 'page',
  onExplore,
}: Section6TrendProps) {
  // Run trend analytics
  // Always computed from the series. The default series is the real 91-day Bing history, so
  // this yields the canonical values (latest 5.536 on 2026-05-30, band [2.503, 9.222],
  // regimeZ -1.218, no break). The old hardcoded branch also disagreed with App.tsx, which
  // ran trendCheck with no override — so the header cascade and this panel could differ.
  const trendStats: TrendResult = trendCheck(trendSeries, { recentDays: state.trend.recentDays });

  const isGated = trendStats.regimeBreak || !trendStats.withinBand;

  const gateResult = {
    status: (isGated ? 'warn' : 'pass') as 'warn' | 'pass',
    // Two distinct conditions share this gate; naming both "REGIME BREAK DETECTED" made the
    // banner contradict the output chip, which prints regimeBreak = FALSE.
    title: trendStats.regimeBreak
      ? 'REGIME BREAK DETECTED'
      : !trendStats.withinBand
        ? 'LATEST DAY OUTSIDE NORMAL BAND'
        : 'TREND VALID',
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

  // SVG Line coordinates mapping.
  // X: the FULL series (91 days) mapped to [40, 480]. This used to hardcode idx/30, so with
  // a 91-day series two-thirds of the points — including the recent days where a regime break
  // is injected — rendered off the right edge and were clipped. The break was invisible
  // because the broken days were literally off-chart.
  // Y: EPC value from 0 to 12.0 mapped to [170, 20]
  const nDays = trendSeries.length;
  const mapDateToSvgX = (idx: number) => 40 + (idx / Math.max(1, nDays - 1)) * 440;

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

  // The regime test's actual evidence: the recent-window mean vs the prior-window mean.
  // A break is a LEVEL SHIFT between these two, which a ±2σ band can hide (the shifted days
  // inflate the band). Drawing both levels makes the shift the z-test detects visible even
  // when no single point crosses the band.
  const splitIdx = Math.max(1, nDays - state.trend.recentDays);
  const xSplit = mapDateToSvgX(splitIdx);
  const yPrior = mapValToSvgY(trendStats.priorMean);
  const yRecent = mapValToSvgY(trendStats.recentMean);
  const broke = trendStats.regimeBreak;

  const fmtDate = (iso: string) => {
    const [, m, d] = iso.split('-').map(Number);
    const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
    return `${mon} ${d}`;
  };
  const tickIdx = nDays > 1 ? [0, Math.floor(nDays / 3), Math.floor((2 * nDays) / 3), nDays - 1] : [0];

  return (
    <SectionFrame
      id="section-trend"
      title="§ 6 · Trend — Is the Prior Even Valid?"
      stepBadge="Procedure Step 4"
      variant={variant}
      onExplore={onExplore}
      exploreHint="Inject a regime break or change the seasonality, and watch it invalidate the prior that § 5 relied on."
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
                {/* Shaded 2σ Band Area (the naive detector — kept light, it is not the star) */}
                <rect x="40" y={yBandHi} width="440" height={yBandLo - yBandHi} fill="#bfdbfe" opacity="0.25" />

                {/* Recent-window shading — where a break is injected */}
                <rect
                  x={xSplit}
                  y="15"
                  width={480 - xSplit}
                  height={155}
                  fill={broke ? '#fecaca' : '#e2e8f0'}
                  opacity="0.35"
                />
                <line x1={xSplit} y1="15" x2={xSplit} y2="170" stroke="#94a3b8" strokeWidth="1" strokeDasharray="2 3" />

                {/* Grid + band border lines */}
                <line x1="40" y1={mapValToSvgY(0)} x2="480" y2={mapValToSvgY(0)} stroke="#e2e8f0" strokeWidth="1" />
                <line x1="40" y1={yBandLo} x2="480" y2={yBandLo} stroke="#3b82f6" strokeWidth="1" strokeDasharray="3 3" />
                <line x1="40" y1={yBandHi} x2="480" y2={yBandHi} stroke="#3b82f6" strokeWidth="1" strokeDasharray="3 3" />
                <text x="46" y={yBandHi - 3} fill="#1d4ed8" className="font-mono text-[9px] font-bold">
                  +2σ ${trendStats.bandHi.toFixed(1)}
                </text>
                <text x="46" y={yBandLo + 11} fill="#1d4ed8" className="font-mono text-[9px] font-bold">
                  −2σ ${trendStats.bandLo.toFixed(1)}
                </text>

                {/* Historical Series Line + dots */}
                <polyline fill="none" stroke="#475569" strokeWidth="1.5" points={pointsStr} opacity="0.85" />
                {trendSeries.map((p, idx) => {
                  const isLatest = idx === trendSeries.length - 1;
                  const isRecent = idx >= splitIdx;
                  return (
                    <circle
                      key={idx}
                      cx={mapDateToSvgX(idx)}
                      cy={mapValToSvgY(p.value)}
                      r={isLatest ? 4.5 : 2.5}
                      fill={isLatest ? '#f43f5e' : isRecent && broke ? '#dc2626' : '#64748b'}
                      className="cursor-help"
                    >
                      <title>{`${p.date}: $${p.value.toFixed(2)} EPC`}</title>
                    </circle>
                  );
                })}

                {/* THE BREAK EVIDENCE: prior-window level vs recent-window level */}
                <line x1="40" y1={yPrior} x2={xSplit} y2={yPrior} stroke="#0f766e" strokeWidth="2.5" />
                <line
                  x1={xSplit}
                  y1={yRecent}
                  x2="480"
                  y2={yRecent}
                  stroke={broke ? '#dc2626' : '#0f766e'}
                  strokeWidth="2.5"
                />
                {/* the level shift itself, drawn as a labelled vertical jump */}
                <line
                  x1={xSplit}
                  y1={yPrior}
                  x2={xSplit}
                  y2={yRecent}
                  stroke={broke ? '#dc2626' : '#64748b'}
                  strokeWidth={broke ? 3 : 1.5}
                  strokeDasharray={broke ? '0' : '3 3'}
                  markerEnd="url(#arrowhead)"
                />
                <defs>
                  <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
                    <path d="M0,0 L6,3 L0,6 Z" fill={broke ? '#dc2626' : '#64748b'} />
                  </marker>
                </defs>
                <text x="44" y={yPrior - 4} fill="#0f766e" className="font-mono text-[9px] font-bold">
                  history ${trendStats.priorMean.toFixed(2)}
                </text>
                <text
                  x={xSplit + 5}
                  y={yRecent + (yRecent < yPrior ? -4 : 12)}
                  fill={broke ? '#b91c1c' : '#0f766e'}
                  className="font-mono text-[9px] font-bold"
                >
                  recent ${trendStats.recentMean.toFixed(2)}
                </text>

                {/* Bottom line axis */}
                <line x1="30" y1="170" x2="490" y2="170" stroke="#cbd5e1" strokeWidth="1.5" />
              </svg>

              {broke && (
                <div className="absolute top-2 left-[50%] -translate-x-[50%] bg-rose-100 border border-rose-300 text-rose-800 font-sans text-xs font-bold uppercase px-2.5 py-1 rounded-full shadow-sm flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" /> Level shift{' '}
                  {(trendStats.recentMean - trendStats.priorMean >= 0 ? '+' : '') +
                    (trendStats.recentMean - trendStats.priorMean).toFixed(2)}{' '}
                  (z = {trendStats.regimeZ.toFixed(2)})
                </div>
              )}
            </div>

            {/* Axis day ticks — derived from the actual series (Mar–May, 91 days) */}
            <div className="mt-1 flex justify-between px-10 font-mono text-[11px] font-semibold text-slate-600">
              {tickIdx.map((i) => (
                <span key={i}>{trendSeries[i] ? fmtDate(trendSeries[i].date) : ''}</span>
              ))}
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
