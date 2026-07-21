import { ShapeStats, describeShape } from '../../kernel/shape';
import { AppState, Action } from '../../state/store';
import SectionFrame from '../SectionFrame';

interface Section1ShapeProps {
  state: AppState;
  dispatch: (action: Action) => void;
  shapeStats: ShapeStats;
  isDefault: boolean;
  variant?: 'page' | 'explore';
  onExplore?: () => void;
}

export default function Section1Shape({
  state,
  dispatch,
  shapeStats,
  isDefault,
  variant = 'page',
  onExplore,
}: Section1ShapeProps) {
  // Compute gate conditions
  const skewHigh = Math.abs(shapeStats.skew) > 1.0;
  const top1High = shapeStats.top1Share > 0.10;
  const zeroHigh = shapeStats.zeroShare > 0.50;

  const isGated = skewHigh || top1High || zeroHigh;

  const gateResult = {
    status: (isGated ? 'warn' : 'pass') as 'warn' | 'pass',
    title: isGated ? 'SHAPE RISK DETECTED' : 'SHAPE PASSED',
    description: isGated
      ? `Data exhibits severe violations of standard normal assumptions: ${
          zeroHigh ? `[Zero-Inflation = ${(shapeStats.zeroShare * 100).toFixed(1)}%] ` : ''
        }${
          skewHigh ? `[Skewness = ${shapeStats.skew.toFixed(1)}] ` : ''
        }${
          top1High ? `[Top-1% Share = ${(shapeStats.top1Share * 100).toFixed(1)}%] ` : ''
        }. A standard row-level t-test is completely invalid. You must use robust rank or bootstrap methods.`
      : 'Data distributions are close to symmetrical. Mean is a stable representational statistic.',
  };

  // Generate SVG histogram bins
  // Zero bar is separate. Let's make 15 bins for the non-zeros
  const binCount = 14;
  const bins = new Array(binCount + 1).fill(0); // bin 0 is exact zero, bins 1..14 are values
  
  // Dynamic scale depending on whale trimming
  const maxVal = state.shape.trimWhales ? 40 : 250;
  const binWidth = maxVal / binCount;

  // Distribute into bins
  // To avoid performance issues in state loops, we can use shapeStats.n and sample
  // We mock a histogram layout based on shapeStats to keep it reactive and clean
  let zeroHeight = shapeStats.zeroShare * 100;
  // Non-zero distribution is exponentially decaying / lognormal
  const nonZeroTotal = 100 - zeroHeight;
  
  // Procedural bin heights to perfectly reflect current sliders
  bins[0] = zeroHeight;
  let remaining = nonZeroTotal;
  for (let b = 1; b <= binCount; b++) {
    // Heavy tail increases skew -> dumps more weight into early bins and creates a long, thin tail
    const decayFactor = 0.4 + (state.shape.tailShape / 10) * 0.9;
    const binWeight = remaining * (1 - Math.exp(-decayFactor));
    bins[b] = binWeight;
    remaining -= binWeight;
  }
  // Put remaining in the last bin
  bins[binCount] += remaining;

  const maxBinHeight = Math.max(...bins);

  return (
    <SectionFrame
      id="section-shape"
      title="§ 1 · Shape — Is the Mean Trustworthy?"
      stepBadge="Procedure Step 1"
      variant={variant}
      onExplore={onExplore}
      exploreHint="Change the zero share, the tail heaviness, or trim the whales — and watch whether the mean stays trustworthy."
      inputChipText={`Row-level clicked clickouts (n = ${shapeStats.n})`}
      outputChipText={`${isGated ? 'Shape FLAGGED' : 'Shape verified'} (skew = ${shapeStats.skew.toFixed(2)} | zeros = ${(shapeStats.zeroShare * 100).toFixed(1)}%)`}
      gateResult={gateResult}
      controls={
        <div className="space-y-4 text-xs">
          {/* Slider 1: Sample Size */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Sample Size (n)</span>
              <span className="font-mono font-bold text-blue-600">{state.shape.n}</span>
            </div>
            <input
              type="range"
              min="200"
              max="10000"
              step="100"
              value={state.shape.n}
              onChange={(e) => dispatch({ type: 'SET_SHAPE', payload: { n: parseInt(e.target.value) } })}
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
          </div>

          {/* Slider 2: Zero Inflation */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Zero-Inflation (Zero-clicks)</span>
              <span className="font-mono font-bold text-blue-600">
                {(state.shape.zeroInflation * 100).toFixed(1)}%
              </span>
            </div>
            <input
              type="range"
              min="0.0"
              max="0.95"
              step="0.01"
              value={state.shape.zeroInflation}
              onChange={(e) =>
                dispatch({ type: 'SET_SHAPE', payload: { zeroInflation: parseFloat(e.target.value) } })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
          </div>

          {/* Slider 3: Tail Heaviness */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Tail Heaviness (Skew)</span>
              <span className="font-mono font-bold text-blue-600">
                {state.shape.tailShape.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min="1.0"
              max="10.0"
              step="0.1"
              value={state.shape.tailShape}
              onChange={(e) =>
                dispatch({ type: 'SET_SHAPE', payload: { tailShape: parseFloat(e.target.value) } })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
          </div>

          {/* Toggle: Whale Trimming */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <div>
              <span className="font-semibold text-slate-700">Whale Trimming</span>
              <p className="text-[10px] text-slate-400 mt-0.5">Remove top 1% outlier click revenue</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={state.shape.trimWhales}
                onChange={(e) =>
                  dispatch({ type: 'SET_SHAPE', payload: { trimWhales: e.target.checked } })
                }
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
        </div>
      }
      visualization={
        <div className="flex flex-col h-full justify-between">
          <div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-200">
              <span className="font-sans text-xs font-bold text-slate-600 uppercase tracking-wider">
                Revenue Distribution Histogram
              </span>
              <div className="flex gap-4 font-mono text-xs font-semibold">
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-rose-500"></span> Mean: ${shapeStats.mean.toFixed(3)}
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500"></span> Median: ${shapeStats.median.toFixed(3)}
                </span>
              </div>
            </div>

            {/* SVG histogram stage */}
            <div className="relative mt-4 h-56 bg-slate-50 border border-slate-200 rounded-lg p-2 overflow-hidden">
              <svg width="100%" height="100%" viewBox="0 0 500 200" preserveAspectRatio="none">
                {/* Draw grid lines */}
                <line x1="0" y1="50" x2="500" y2="50" stroke="#f1f5f9" strokeWidth="1" />
                <line x1="0" y1="100" x2="500" y2="100" stroke="#f1f5f9" strokeWidth="1" />
                <line x1="0" y1="150" x2="500" y2="150" stroke="#f1f5f9" strokeWidth="1" />

                {/* Draw Bins */}
                {bins.map((val, idx) => {
                  const barWidth = 460 / (binCount + 1);
                  const barHeight = (val / maxBinHeight) * 160;
                  const x = 30 + idx * barWidth;
                  const y = 180 - barHeight;

                  return (
                    <g key={idx} className="group">
                      <rect
                        x={x}
                        y={y}
                        width={barWidth - 2}
                        height={barHeight}
                        fill={idx === 0 ? '#3b82f6' : '#94a3b8'}
                        className="transition-all duration-300 hover:fill-blue-400 cursor-help"
                      />
                      <title>{`${idx === 0 ? 'Exact Zero' : `Bin ${idx}`} : ${val.toFixed(1)}%`}</title>
                    </g>
                  );
                })}

                {/* Mean and Median Markers */}
                {/* Map Mean EPC to x position. Let's make it proportional to maxVal */}
                {(() => {
                  const xMean = 30 + Math.min(450, (shapeStats.mean / maxVal) * 450);
                  const xMedian = 30 + Math.min(450, (shapeStats.median / maxVal) * 450);

                  return (
                    <>
                      {/* Mean dashed line */}
                      <line
                        x1={xMean}
                        y1="10"
                        x2={xMean}
                        y2="180"
                        stroke="#f43f5e"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                      {/* Median dashed line */}
                      <line
                        x1={xMedian}
                        y1="10"
                        x2={xMedian}
                        y2="180"
                        stroke="#10b981"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                    </>
                  );
                })()}

                {/* Bottom line */}
                <line x1="10" y1="180" x2="490" y2="180" stroke="#94a3b8" strokeWidth="1.5" />
              </svg>

              {/* Custom floating labels */}
              <div className="absolute top-2 left-10 font-mono text-xs font-semibold text-blue-700 bg-blue-50/90 px-1.5 py-0.5 rounded border border-blue-200">
                Zeros ({bins[0].toFixed(1)}%)
              </div>
              <div className="absolute top-2 right-10 font-mono text-xs font-semibold text-slate-700 bg-white/90 px-1.5 py-0.5 rounded border border-slate-300">
                Non-Zero Revenue Tail ({maxVal === 40 ? '< $40' : '< $250'})
              </div>
            </div>

            {/* X Axis label */}
            <div className="mt-1 flex justify-between px-8 font-mono text-xs font-medium text-slate-600">
              <span>$0.00 (Zeros)</span>
              <span>${(maxVal / 2).toFixed(0)}</span>
              <span>${maxVal.toFixed(0)}</span>
            </div>
          </div>

          {/* Quick Shape Summary Chips */}
          <div className="mt-4 grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-center">
              <span className="text-slate-600 block text-xs font-bold uppercase mb-0.5">Zero Share</span>
              <strong className="text-slate-900 text-sm">{(shapeStats.zeroShare * 100).toFixed(1)}%</strong>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-center">
              <span className="text-slate-600 block text-xs font-bold uppercase mb-0.5">Biased Skew</span>
              <strong className="text-slate-900 text-sm">{shapeStats.skew.toFixed(2)}</strong>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-center">
              <span className="text-slate-600 block text-xs font-bold uppercase mb-0.5">Top 1% Share</span>
              <strong className="text-slate-900 text-sm">{(shapeStats.top1Share * 100).toFixed(1)}%</strong>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-center">
              <span className="text-slate-600 block text-xs font-bold uppercase mb-0.5">Max Value</span>
              <strong className="text-slate-900 text-sm">${shapeStats.max.toFixed(1)}</strong>
            </div>
          </div>
        </div>
      }
    />
  );
}
