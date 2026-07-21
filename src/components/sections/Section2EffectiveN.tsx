import { useState } from 'react';
import { Play, RotateCcw, AlertCircle } from 'lucide-react';
import { ClusterStats } from '../../kernel/cluster';
import { VisitPairs } from '../../state/derive';
import { ShapeStats } from '../../kernel/shape';
import { AppState, Action } from '../../state/store';
import { runAaCalibration as runAa } from '../../kernel/aacalibration';
import { createRng } from '../../kernel/rng';
import SectionFrame from '../SectionFrame';

interface Section2EffectiveNProps {
  state: AppState;
  dispatch: (action: Action) => void;
  clusterStats: ClusterStats;
  shapeStats: ShapeStats;
  visitPairs: VisitPairs;
  isDefault: boolean;
  variant?: 'page' | 'explore';
  onExplore?: () => void;
}

export default function Section2EffectiveN({
  state,
  dispatch,
  clusterStats,
  shapeStats,
  visitPairs,
  isDefault,
  variant = 'page',
  onExplore,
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

  // Run the A/A calibration. Explicit, user-triggered, and delegated to the kernel —
  // the previous inline version incremented the OUTER loop variable in its inner loop
  // (`for (let c = 0; c < clicksPerVisit; v++)`), so every row landed in a single cluster,
  // designEffect returned deff = 1, and the naive and cluster tests were identical by
  // construction. The demonstration could not fire.
  const runAaCalibration = () => {
    setIsRunningAa(true);
    dispatch({ type: 'RESET_AA_STATS' });
    dispatch({ type: 'SET_AA_ACTIVE', payload: true });

    // Yield a frame so the "running" state paints before the ~50 ms of work.
    setTimeout(() => {
      const result = runAa({
        rounds: 300,
        armSize: 250,
        clicksPerVisit: state.cluster.clicksPerVisit,
        icc: state.cluster.icc,
        zeroShare: state.shape.zeroInflation,
        seed: 101,
        alpha: 0.05,
      });
      dispatch({
        type: 'SET_AA_RESULT',
        payload: {
          rounds: result.rounds,
          naiveRejects: result.naiveRejects,
          clusterRejects: result.clusterRejects,
        },
      });
      setIsRunningAa(false);
    }, 0);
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
      variant={variant}
      onExplore={onExplore}
      exploreHint="Raise the clicks-per-visit or the within-visit correlation, then run the A/A test to see the naive false-positive rate climb."
      inputChipText={`Verified shape (n = ${clusterStats.n} | skew = ${shapeStats.skew.toFixed(2)})`}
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
              onChange={(e) =>
                dispatch({
                  type: 'SET_CLUSTER',
                  payload: { clicksPerVisit: parseFloat(e.target.value) },
                })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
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
          {/* ---- DETECT: does the first click's outcome predict the second's? ---- */}
          <div className="mb-5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="font-sans text-xs font-bold text-slate-700 uppercase tracking-wider">
                Are visits correlated?
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                does the 1st click-out predict the 2nd?
              </span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <CloudPanel
                title="Same visit"
                subtitle="two click-outs, one visitor"
                r={visitPairs.sameR}
                caption={`if the 1st converts, the 2nd converts ${(visitPairs.same.ifConv * 100).toFixed(0)}% (vs ${(visitPairs.same.ifZero * 100).toFixed(0)}% otherwise)`}
                accent="#dc2626"
              />
              <CloudPanel
                title="Different visits"
                subtitle="clicks re-paired at random"
                r={visitPairs.crossR}
                caption={`the 1st tells you nothing: ${(visitPairs.cross.ifConv * 100).toFixed(0)}% vs ${(visitPairs.cross.ifZero * 100).toFixed(0)}%`}
                accent="#64748b"
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
              Click-outs from the <strong>same visit are correlated</strong> (r ={' '}
              {visitPairs.sameR.toFixed(2)}) — the cloud tilts, the first outcome predicts the
              second. Re-paired across visits they aren&rsquo;t (r = {visitPairs.crossR.toFixed(2)}) —
              a round, structureless blob. That correlation is why the rows aren&rsquo;t
              independent; size-weighted across all {clusterStats.k.toLocaleString()} visits it is
              the <strong>intra-class correlation, ICC = {clusterStats.icc.toFixed(3)}</strong>,
              which drives everything below. <span className="text-slate-400">(Pearson vs Spearman,
              and where each breaks — open the frame.)</span>
            </p>
          </div>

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

/**
 * An illustrative correlation cloud. Generates points from a bivariate normal with the
 * MEASURED correlation r, so it reads instantly as "correlation" (a tilted ellipse for a real
 * correlation, a round blob for none) without the raw-revenue scatter's 79%-zero pile-up.
 * The dashed line is the fit whose slope encodes r; the caption carries the real conditional
 * numbers so the picture stays honest.
 */
function CloudPanel({
  title,
  subtitle,
  r,
  caption,
  accent,
}: {
  title: string;
  subtitle: string;
  r: number;
  caption: string;
  accent: string;
}) {
  const rc = Math.max(-0.98, Math.min(0.98, r));
  const rng = createRng(Math.round(Math.abs(rc) * 1000) + 3);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 90; i++) {
    const x = rng.nextNormal(0, 1);
    const y = rc * x + Math.sqrt(Math.max(0, 1 - rc * rc)) * rng.nextNormal(0, 1);
    pts.push([x, y]);
  }
  const map = (v: number) => 50 + (Math.max(-2.6, Math.min(2.6, v)) / 2.6) * 40; // sd → px
  const lineX1 = map(-2.6);
  const lineY1 = 100 - map(rc * -2.6);
  const lineX2 = map(2.6);
  const lineY2 = 100 - map(rc * 2.6);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
      <div className="flex items-baseline justify-between">
        <div>
          <span className="block font-sans text-[11px] font-bold text-slate-700">{title}</span>
          <span className="block font-sans text-[9px] text-slate-400">{subtitle}</span>
        </div>
        <span
          className="font-mono text-sm font-extrabold"
          style={{ color: accent }}
          title="r = correlation coefficient. 0 = one click-out tells you nothing about the other (independent); 1 = they move together perfectly."
        >
          r = {r.toFixed(2)}
        </span>
      </div>
      <svg viewBox="0 0 100 100" className="mt-1.5 aspect-[3/2] w-full">
        <rect x="6" y="6" width="88" height="88" fill="white" stroke="#e2e8f0" strokeWidth="1" />
        <line x1={lineX1} y1={lineY1} x2={lineX2} y2={lineY2} stroke={accent} strokeWidth="1.5" strokeDasharray="3 2" opacity="0.7" />
        {pts.map((p, i) => (
          <circle key={i} cx={map(p[0])} cy={100 - map(p[1])} r="1.5" fill={accent} opacity="0.45" />
        ))}
      </svg>
      <p className="mt-1 text-center font-sans text-[9px] leading-tight text-slate-500">{caption}</p>
    </div>
  );
}
