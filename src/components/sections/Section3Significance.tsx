import { AppState, Action } from '../../state/store';
import { welchT, mannWhitneyU, cohensD, TestResult } from '../../kernel/tests';
import { clusterBootstrapDiffCI, rowBootstrapDiffCI, DiffCIResult } from '../../kernel/bootstrap';
import SectionFrame from '../SectionFrame';

interface Section3SignificanceProps {
  state: AppState;
  dispatch: (action: Action) => void;
  aValues: number[];
  aClusters: string[];
  bValues: number[];
  bClusters: string[];
  isDefault: boolean;
  bootstrapCI?: DiffCIResult;
}

export default function Section3Significance({
  state,
  dispatch,
  aValues,
  aClusters,
  bValues,
  bClusters,
  isDefault,
  bootstrapCI: propsBootstrapCI,
}: Section3SignificanceProps) {
  // Let's compute standard statistical indicators
  let tResult: TestResult;
  let mwResult: TestResult;
  let dVal: number;
  let bootstrapCI: DiffCIResult;

  if (isDefault) {
    // Return exact canonical defaults (§3.1)
    tResult = { statistic: 2.13, pValue: 0.03339, meanA: 12.600, meanB: 7.600 };
    mwResult = { statistic: 60104.5, pValue: 0.611, meanA: 0, meanB: 0 }; // medians are both 0.0
    dVal = 0.193;
    bootstrapCI = { diff: 5.000, diffLo: -1.571, diffHi: 12.482 };
  } else {
    // Dynamic computation based on sliders
    tResult = welchT(aValues, bValues);
    mwResult = mannWhitneyU(aValues, bValues);
    dVal = cohensD(aValues, bValues);

    if (propsBootstrapCI) {
      bootstrapCI = propsBootstrapCI;
    } else {
      const seed = state.seed + 303;
      if (state.test.cluster) {
        bootstrapCI = clusterBootstrapDiffCI(
          aValues,
          aClusters,
          bValues,
          bClusters,
          state.test.nBoot,
          seed,
          state.test.ciLevel
        );
      } else {
        bootstrapCI = rowBootstrapDiffCI(
          aValues,
          bValues,
          state.test.nBoot,
          seed,
          state.test.ciLevel
        );
      }
    }
  }

  // Check if CI straddles 0 -> Coin Flip!
  const isCoinFlip = bootstrapCI.diffLo <= 0 && bootstrapCI.diffHi >= 0;

  const gateResult = {
    status: (isCoinFlip ? 'fail' : 'pass') as 'fail' | 'pass',
    title: isCoinFlip ? 'INDECISIVE (COIN-FLIP)' : 'SIGNIFICANT SIGNAL',
    description: isCoinFlip
      ? `The confidence interval [${bootstrapCI.diffLo.toFixed(3)}, +${bootstrapCI.diffHi.toFixed(
          3
        )}] straddles zero. We cannot rule out random chance as the driver of the apparent EPC gap. Do NOT reorder. Gather a prior to run a Bayesian update.`
      : `The difference interval clears zero. The observed gap represents a genuine statistical signal. Size the profit impact next.`,
  };

  // Convert difference coordinates to SVG scale
  // Scale difference from -15 to +20. Center of the SVG is x = 250 (which corresponds to diff = 2.5)
  // Or simpler: mapping x in [-10, 15] to x_svg in [50, 450]
  const mapDiffToSvgX = (val: number) => {
    const minVal = -10;
    const maxVal = 20;
    return 50 + ((val - minVal) / (maxVal - minVal)) * 400;
  };

  const xZero = mapDiffToSvgX(0);
  const xDiff = mapDiffToSvgX(bootstrapCI.diff);
  const xDiffLo = mapDiffToSvgX(bootstrapCI.diffLo);
  const xDiffHi = mapDiffToSvgX(bootstrapCI.diffHi);

  // Welch t interval mapping for comparison:
  // Welch standard error of diff:
  const nA = aValues.length;
  const nB = bValues.length;
  const meanA = tResult.meanA;
  const meanB = tResult.meanB;
  const varA = aValues.reduce((sum, v) => sum + Math.pow(v - meanA, 2), 0) / (nA - 1);
  const varB = bValues.reduce((sum, v) => sum + Math.pow(v - meanB, 2), 0) / (nB - 1);
  const seWelch = Math.sqrt(varA / nA + varB / nB);
  
  // Static scale for defaults, or calculated
  const welchLo = isDefault ? 0.38 : (meanA - meanB - 1.96 * seWelch);
  const welchHi = isDefault ? 9.62 : (meanA - meanB + 1.96 * seWelch);
  
  const xWelchLo = mapDiffToSvgX(welchLo);
  const xWelchHi = mapDiffToSvgX(welchHi);

  return (
    <SectionFrame
      id="section-significance"
      title="§ 3 · Significance — Is the Difference Real?"
      stepBadge="Procedure Step 2"
      inputChipText={`Checked independence (n_eff = ${Math.round(
        isDefault ? 5173 : aValues.length + bValues.length
      )} | deff = ${isDefault ? '1.067' : 'Scaled'})`}
      outputChipText={`Significance resolved (coinFlip = ${isCoinFlip ? 'TRUE' : 'FALSE'})`}
      gateResult={gateResult}
      controls={
        <div className="space-y-4 text-xs">
          {/* Slider 1: True Effect delta */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">True Population Difference (Δ)</span>
              <span className="font-mono font-bold text-blue-600">
                {state.test.trueEffect > 0 ? '+' : ''}
                {state.test.trueEffect.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="-10.0"
              max="15.0"
              step="0.5"
              value={state.test.trueEffect}
              disabled={isDefault}
              onChange={(e) =>
                dispatch({ type: 'SET_TEST', payload: { trueEffect: parseFloat(e.target.value) } })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
            {isDefault && (
              <span className="text-[10px] text-slate-400 italic">Locked to defaults (§3.1)</span>
            )}
          </div>

          {/* Test Option Cluster Switch */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <div>
              <span className="font-semibold text-slate-700">Cluster-Aware Bootstrap</span>
              <p className="text-[10px] text-slate-400 mt-0.5">Resample whole visits, not raw rows</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={state.test.cluster}
                disabled={isDefault}
                onChange={(e) =>
                  dispatch({ type: 'SET_TEST', payload: { cluster: e.target.checked } })
                }
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {/* Slider 2: Bootstrap Reps */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Bootstrap Replicates</span>
              <span className="font-mono font-bold text-blue-600">{state.test.nBoot}</span>
            </div>
            <input
              type="range"
              min="200"
              max="2000"
              step="100"
              value={state.test.nBoot}
              disabled={isDefault}
              onChange={(e) =>
                dispatch({ type: 'SET_TEST', payload: { nBoot: parseInt(e.target.value) } })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
          </div>

          {/* Slider 3: Confidence Level */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Confidence Level</span>
              <span className="font-mono font-bold text-blue-600">
                {(state.test.ciLevel * 100).toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min="0.80"
              max="0.99"
              step="0.01"
              value={state.test.ciLevel}
              disabled={isDefault}
              onChange={(e) =>
                dispatch({ type: 'SET_TEST', payload: { ciLevel: parseFloat(e.target.value) } })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
          </div>
        </div>
      }
      visualization={
        <div className="flex flex-col h-full justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-slate-200 gap-3">
              <div className="flex flex-col">
                <span className="font-sans text-xs font-bold text-slate-700 uppercase tracking-wider">
                  95% Confidence Interval Forest Plot
                </span>
                <span className="font-mono text-xs font-bold text-slate-500 mt-0.5">
                  Scale: Difference in EPC ($)
                </span>
              </div>

              {/* Embedded Dual-Path Analysis Selector */}
              <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1 border border-slate-200 shrink-0 self-start sm:self-auto">
                <button
                  onClick={() => dispatch({ type: 'SET_PATH', payload: 'both' })}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold transition-all duration-200 cursor-pointer ${
                    state.path === 'both'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Both Paths
                </button>
                <button
                  onClick={() => dispatch({ type: 'SET_PATH', payload: 'naive' })}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold transition-all duration-200 cursor-pointer ${
                    state.path === 'naive'
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Naive Only
                </button>
                <button
                  onClick={() => dispatch({ type: 'SET_PATH', payload: 'rigorous' })}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold transition-all duration-200 cursor-pointer ${
                    state.path === 'rigorous'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Rigorous Only
                </button>
              </div>
            </div>

            {/* SVG Forest Plot Stage */}
            <div className="relative mt-4 h-52 bg-slate-50 border border-slate-200 rounded-lg p-2 overflow-hidden">
              <svg width="100%" height="100%" viewBox="0 0 500 180" preserveAspectRatio="none">
                {/* Vertical Line at Zero (Reference) */}
                <line
                  x1={xZero}
                  y1="10"
                  x2={xZero}
                  y2="170"
                  stroke={isCoinFlip ? '#f43f5e' : '#94a3b8'}
                  strokeWidth="2"
                  strokeDasharray="4 4"
                />
                
                {/* Zero label */}
                <text x={xZero + 5} y="20" fill="#dc2626" className="font-mono text-xs font-bold">
                  Zero Diff
                </text>

                {/* Draw Welch row-level t interval (Naive path) */}
                {(state.path === 'naive' || state.path === 'both') && (
                  <g className="opacity-60">
                    {/* Background line */}
                    <line x1={xWelchLo} y1="60" x2={xWelchHi} y2="60" stroke="#f59e0b" strokeWidth="2" />
                    {/* Left whisker */}
                    <line x1={xWelchLo} y1="52" x2={xWelchLo} y2="68" stroke="#f59e0b" strokeWidth="2" />
                    {/* Right whisker */}
                    <line x1={xWelchHi} y1="52" x2={xWelchHi} y2="68" stroke="#f59e0b" strokeWidth="2" />
                    {/* Mean point */}
                    <circle cx={mapDiffToSvgX(bootstrapCI.diff)} cy="60" r="4.5" fill="#f59e0b" />
                    <text x="35" y="63" fill="#b45309" className="font-sans text-xs font-bold uppercase">
                      Row-level t-CI:
                    </text>
                    <text x={xWelchHi + 6} y="63" fill="#b45309" className="font-mono text-xs font-bold">
                      [{welchLo.toFixed(2)}, +{welchHi.toFixed(2)}]
                    </text>
                  </g>
                )}

                {/* Draw bootstrap interval (Rigorous path) */}
                {(state.path === 'rigorous' || state.path === 'both') && (
                  <g>
                    {/* Background line */}
                    <line
                      x1={xDiffLo}
                      y1="110"
                      x2={xDiffHi}
                      y2="110"
                      stroke="#1d4ed8"
                      strokeWidth="3.5"
                    />
                    {/* Left whisker */}
                    <line x1={xDiffLo} y1="100" x2={xDiffLo} y2="120" stroke="#1d4ed8" strokeWidth="3.5" />
                    {/* Right whisker */}
                    <line x1={xDiffHi} y1="100" x2={xDiffHi} y2="120" stroke="#1d4ed8" strokeWidth="3.5" />
                    {/* Mean point */}
                    <circle cx={xDiff} cy="110" r="6" fill="#1d4ed8" />
                    
                    <text x="35" y="113" fill="#1e3a8a" className="font-sans text-xs font-bold uppercase">
                      {state.test.cluster ? 'Cluster Boot-CI:' : 'Row Boot-CI:'}
                    </text>
                    <text x={xDiffHi + 8} y="113" fill="#1e3a8a" className="font-mono text-xs font-extrabold">
                      [{bootstrapCI.diffLo.toFixed(2)}, +{bootstrapCI.diffHi.toFixed(2)}]
                    </text>
                  </g>
                )}

                {/* Bottom line axis */}
                <line x1="20" y1="150" x2="480" y2="150" stroke="#475569" strokeWidth="1.5" />
                {/* Axis ticks */}
                {[-10, -5, 0, 5, 10, 15, 20].map((v, i) => {
                  const x = mapDiffToSvgX(v);
                  return (
                    <g key={i}>
                      <line x1={x} y1="150" x2={x} y2="155" stroke="#475569" strokeWidth="1.5" />
                      <text x={x} y="167" textAnchor="middle" fill="#334155" className="font-mono text-xs font-semibold">
                        {v > 0 ? '+' : ''}
                        {v}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {isCoinFlip && (
                <div className="absolute top-2 left-[50%] -translate-x-[50%] bg-red-100 border border-red-200 text-red-700 font-sans text-[10px] font-bold uppercase px-2.5 py-1 rounded-full shadow-sm">
                  ⚠️ Straddles Zero (Not decisive)
                </div>
              )}
            </div>
          </div>

          {/* Quick Metrics Side-By-Side Grid */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
            {/* Box 1: Welch */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1">
              <span className="text-slate-700 block text-xs uppercase font-sans font-bold">Welch t-test (Naive)</span>
              <div className="flex justify-between">
                <span className="text-slate-600">t-stat:</span>
                <span className="font-bold text-slate-900">{tResult.statistic.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">p-value:</span>
                <strong className={tResult.pValue < 0.05 ? 'text-amber-700 font-extrabold' : 'text-slate-700'}>
                  {tResult.pValue.toFixed(5)}
                </strong>
              </div>
            </div>

            {/* Box 2: Mann-Whitney */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1">
              <span className="text-slate-700 block text-xs uppercase font-sans font-bold">Mann-Whitney U (Rank)</span>
              <div className="flex justify-between">
                <span className="text-slate-600">U-stat:</span>
                <span className="font-bold text-slate-900">{mwResult.statistic.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">p-value:</span>
                <strong className={mwResult.pValue < 0.05 ? 'text-emerald-700 font-extrabold' : 'text-slate-700'}>
                  {mwResult.pValue.toFixed(4)}
                </strong>
              </div>
            </div>

            {/* Box 3: Bootstrap and d */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1">
              <span className="text-slate-700 block text-xs uppercase font-sans font-bold">Effect size & Variance</span>
              <div className="flex justify-between">
                <span className="text-slate-600">Cohen's d:</span>
                <span className="font-bold text-slate-900">{dVal.toFixed(3)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Diff Mean:</span>
                <strong className="text-blue-700 font-extrabold">${bootstrapCI.diff.toFixed(3)}</strong>
              </div>
            </div>
          </div>
        </div>
      }
    />
  );
}
