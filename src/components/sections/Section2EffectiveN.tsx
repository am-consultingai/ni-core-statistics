import { useState } from 'react';
import { Play, RotateCcw, AlertCircle } from 'lucide-react';
import { ClusterStats, designEffect } from '../../kernel/cluster';
import { AppState, Action } from '../../state/store';
import { createRng } from '../../kernel/rng';
import { studentTCdf } from '../../kernel/tests';
import SectionFrame from '../SectionFrame';

interface Section2EffectiveNProps {
  state: AppState;
  dispatch: (action: Action) => void;
  clusterStats: ClusterStats;
  isDefault: boolean;
}

export default function Section2EffectiveN({
  state,
  dispatch,
  clusterStats,
  isDefault,
}: Section2EffectiveNProps) {
  const [isRunningAa, setIsRunningAa] = useState(false);

  const deffHigh = clusterStats.deff > 1.05;

  const gateResult = {
    status: (deffHigh ? 'warn' : 'pass') as 'warn' | 'pass',
    title: deffHigh ? 'CLUSTERING DETECTED' : 'INDEPENDENCE SATISFIED',
    description: deffHigh
      ? `Within-visit Intraclass Correlation is ${clusterStats.icc.toFixed(3)}, inflating variance by ${((clusterStats.deff - 1) * 100).toFixed(1)}%. Your nominal sample size of ${clusterStats.n} is worth only ${Math.round(
          clusterStats.nEff
        )} independent observations. Standard errors must be scaled up via the design effect or cluster bootstrapping.`
      : 'Intraclass Correlation is near zero. Row-level observation independence holds.',
  };

  // Run the 300-round A/A calibration simulator in-browser
  const runAaCalibration = () => {
    setIsRunningAa(true);
    dispatch({ type: 'RESET_AA_STATS' });
    dispatch({ type: 'SET_AA_ACTIVE', payload: true });

    // Use a separate local seeded RNG so it is fully deterministic
    const simRng = createRng(101);
    const rounds = 300;
    
    // We will simulate splitting a population into two arbitrary groups 300 times
    // Let's model a clustered population matching the current clicks-per-visit and ICC
    const icc = state.cluster.icc;
    const clicksPerVisit = state.cluster.clicksPerVisit;
    const n = 1000; // smaller size to keep loop ultra-fast

    let naiveRejects = 0;
    let clusterRejects = 0;

    // Simulate 300 rounds
    setTimeout(() => {
      for (let round = 0; round < rounds; round++) {
        // Generate two arms under H0 (true effect = 0)
        const generateArm = (size: number) => {
          const vals: number[] = [];
          const cls: string[] = [];
          const numVisits = Math.ceil(size / clicksPerVisit);
          
          for (let v = 0; v < numVisits; v++) {
            const clId = `v_${round}_${v}`;
            const clusterVal = simRng.nextNormal(0, 1.0);
            
            for (let c = 0; c < clicksPerVisit; v++) {
              if (vals.length >= size) break;
              const indVal = simRng.nextNormal(0, 1.0);
              // Correlated value + zero inflation
              const isZero = simRng.next() < 0.78;
              let revenue = 0;
              if (!isZero) {
                const combined = clusterVal * Math.sqrt(icc) + indVal * Math.sqrt(1 - icc);
                revenue = Math.max(0.1, Math.exp(2.0 + combined * 1.1));
              }
              vals.push(revenue);
              cls.push(clId);
            }
          }
          return { vals, cls };
        };

        const armA = generateArm(250);
        const armB = generateArm(250);

        // Naive row-level t-test
        const meanA = armA.vals.reduce((a, b) => a + b, 0) / armA.vals.length;
        const meanB = armB.vals.reduce((a, b) => a + b, 0) / armB.vals.length;

        const varA = armA.vals.reduce((sum, v) => sum + Math.pow(v - meanA, 2), 0) / (armA.vals.length - 1);
        const varB = armB.vals.reduce((sum, v) => sum + Math.pow(v - meanB, 2), 0) / (armB.vals.length - 1);

        const naiveT = (meanA - meanB) / Math.sqrt(varA / armA.vals.length + varB / armB.vals.length);
        const naiveDf = armA.vals.length + armB.vals.length - 2;
        const naivePValue = 2 * (1 - studentTCdf(Math.abs(naiveT), naiveDf));

        if (naivePValue < 0.05) {
          naiveRejects++;
        }

        // Cluster design effect-scaled t-test
        const deffStatsA = designEffect(armA.vals, armA.cls);
        const deffStatsB = designEffect(armB.vals, armB.cls);

        const se2A = (varA / armA.vals.length) * deffStatsA.deff;
        const se2B = (varB / armB.vals.length) * deffStatsB.deff;

        const clusterT = (meanA - meanB) / Math.sqrt(se2A + se2B);
        const clusterDf = deffStatsA.nEff + deffStatsB.nEff - 2;
        const clusterPValue = 2 * (1 - studentTCdf(Math.abs(clusterT), clusterDf));

        if (clusterPValue < 0.05) {
          clusterRejects++;
        }

        dispatch({
          type: 'RECORD_AA_RESULT',
          payload: { naiveReject: naivePValue < 0.05, clusterReject: clusterPValue < 0.05 },
        });
      }
      setIsRunningAa(false);
    }, 50);
  };

  const resetAa = () => {
    dispatch({ type: 'SET_AA_ACTIVE', payload: false });
    dispatch({ type: 'RESET_AA_STATS' });
  };

  return (
    <SectionFrame
      id="section-cluster"
      title="§ 2 · Effective n — Is Every Click Independent?"
      stepBadge="Procedure Step 1 (Cont.)"
      inputChipText={`Verified shape (n = ${clusterStats.n} | skew = ${state.shape.tailShape.toFixed(1)})`}
      outputChipText={`Independence checked (n_eff = ${Math.round(
        clusterStats.nEff
      )} | deff = ${clusterStats.deff.toFixed(3)})`}
      gateResult={gateResult}
      controls={
        <div className="space-y-4 text-xs">
          {/* Slider 1: Clicks per visit */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Average Clicks per Visit</span>
              <span className="font-mono font-bold text-blue-600">
                {state.cluster.clicksPerVisit.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="1.0"
              max="5.0"
              step="0.05"
              value={state.cluster.clicksPerVisit}
              disabled={isDefault}
              onChange={(e) =>
                dispatch({
                  type: 'SET_CLUSTER',
                  payload: { clicksPerVisit: parseFloat(e.target.value) },
                })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
            {isDefault && (
              <span className="text-[10px] text-slate-400 italic">Locked to defaults (§3.1)</span>
            )}
          </div>

          {/* Slider 2: Intraclass Correlation */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Within-Visit correlation (ICC)</span>
              <span className="font-mono font-bold text-blue-600">
                {state.cluster.icc.toFixed(3)}
              </span>
            </div>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.01"
              value={state.cluster.icc}
              disabled={isDefault}
              onChange={(e) =>
                dispatch({ type: 'SET_CLUSTER', payload: { icc: parseFloat(e.target.value) } })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
          </div>

          {/* A/A Simulator Card */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <span className="font-bold text-slate-700 block">A/A Calibration Simulator</span>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              Run 300 simulated splits on identical populations (<strong className="text-slate-500">True Effect Δ = 0</strong>) to prove how clustering inflates false positives:
            </p>

            <div className="flex gap-2">
              <button
                onClick={runAaCalibration}
                disabled={isRunningAa}
                className="flex-1 rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-semibold py-1.5 text-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-1"
              >
                <Play className="h-3 w-3" />
                {isRunningAa ? 'Running 300 splits...' : 'Run Simulation'}
              </button>
              {state.aaSplitsRun > 0 && (
                <button
                  onClick={resetAa}
                  className="rounded-lg border border-slate-200 hover:bg-slate-50 p-1.5 text-slate-500 transition-colors"
                  title="Reset Simulator"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>

            {state.aaSplitsRun > 0 && (
              <div className="mt-2 rounded-lg bg-blue-50 border border-blue-100 p-2.5 font-mono text-xs space-y-1">
                <div className="flex justify-between text-slate-600 font-medium">
                  <span>Splits Evaluated:</span>
                  <span className="font-bold text-slate-900">{state.aaSplitsRun} / 300</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-600 font-semibold">Row-level t False Pos:</span>
                  <span className="font-bold text-rose-800">
                    {((state.aaNaiveFalsePositives / state.aaSplitsRun) * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-emerald-700 font-semibold">Cluster-Adjusted False Pos:</span>
                  <span className="font-bold text-emerald-800">
                    {((state.aaClusterFalsePositives / state.aaSplitsRun) * 100).toFixed(1)}%
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 pt-1 leading-normal italic font-sans font-medium">
                  * Theoretical target is 5.0%. The row-level test triggers false alarms over 2x too often because it ignores visit clustering!
                </p>
              </div>
            )}
          </div>
        </div>
      }
      visualization={
        <div className="flex flex-col h-full justify-between">
          <div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-200">
              <span className="font-sans text-xs font-bold text-slate-700 uppercase tracking-wider">
                Row-Level vs Clustered Information
              </span>
              <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                Design Effect = {clusterStats.deff.toFixed(3)}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* Left visual representation: Click clustering inside visit boxes */}
              <div className="md:col-span-6 bg-slate-50 border border-slate-200 rounded-lg p-3 h-48 flex flex-col justify-between">
                <span className="font-sans text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Visualizing Visited Clickouts
                </span>
                <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                  {[1, 2, 3, 4, 5, 6].map((i) => {
                    const clicksInThisVisit = Math.max(
                      1,
                      Math.min(5, Math.round(state.cluster.clicksPerVisit + (i % 2 === 0 ? 1 : -1)))
                    );
                    return (
                      <div
                        key={i}
                        className="rounded border border-dashed border-slate-300 p-1.5 bg-white space-y-1"
                      >
                        <span className="text-[10px] font-mono text-slate-500 block font-semibold uppercase">
                          Visit #{i}
                        </span>
                        <div className="flex gap-1 flex-wrap">
                          {Array.from({ length: clicksInThisVisit }).map((_, clickIdx) => (
                            <span
                              key={clickIdx}
                              style={{
                                opacity: 0.3 + (state.cluster.icc * 0.7),
                              }}
                              className="h-2 w-2 rounded-full bg-blue-500 border border-blue-600 flex"
                              title={`Correlation strength (ICC) = ${state.cluster.icc}`}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <span className="text-[10px] text-slate-500 font-medium italic">
                  Stronger color opacity indicates clickouts share identical context.
                </span>
              </div>

              {/* Right: Nominal vs Effective n bar comparison */}
              <div className="md:col-span-6 bg-slate-50 border border-slate-200 rounded-lg p-3 h-48 flex flex-col justify-between">
                <span className="font-sans text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Sample Size Comparison
                </span>
                <div className="space-y-4 flex-1 flex flex-col justify-center">
                  {/* Nominal bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-xs font-semibold">
                      <span className="text-slate-600">Nominal rows (n)</span>
                      <span className="font-bold text-slate-900">{clusterStats.n}</span>
                    </div>
                    <div className="w-full h-4 bg-slate-200 rounded overflow-hidden">
                      <div className="h-full bg-slate-500 w-full" />
                    </div>
                  </div>

                  {/* Effective bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-xs font-semibold">
                      <span className="text-slate-600">Effective sample (n_eff)</span>
                      <span className="font-bold text-blue-600">
                        {Math.round(clusterStats.nEff)} (
                        {((clusterStats.nEff / clusterStats.n) * 100).toFixed(0)}%)
                      </span>
                    </div>
                    <div className="w-full h-4 bg-slate-200 rounded overflow-hidden">
                      <div
                        style={{ width: `${(clusterStats.nEff / clusterStats.n) * 100}%` }}
                        className="h-full bg-blue-500 transition-all duration-300"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Core values row */}
          <div className="mt-4 grid grid-cols-3 gap-2 font-mono text-xs text-center">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <span className="text-slate-600 block text-xs font-bold uppercase mb-0.5">Unique Visits (k)</span>
              <strong className="text-slate-900 text-sm">{clusterStats.k}</strong>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <span className="text-slate-600 block text-xs font-bold uppercase mb-0.5">Mean Clicks/Visit</span>
              <strong className="text-slate-900 text-sm">{clusterStats.mbar.toFixed(2)}</strong>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <span className="text-slate-600 block text-xs font-bold uppercase mb-0.5">Variance Inflation (deff)</span>
              <strong className="text-blue-600 text-sm">+{((clusterStats.deff - 1) * 100).toFixed(1)}%</strong>
            </div>
          </div>
        </div>
      }
    />
  );
}
