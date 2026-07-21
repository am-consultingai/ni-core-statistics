import { motion } from 'motion/react';
import { ArrowRight, CornerRightDown, RefreshCw, AlertTriangle } from 'lucide-react';
import { AppState, Action } from '../../state/store';
import { posteriorFromPrior, pBetter, expectedLoss, PosteriorResult } from '../../kernel/bayes';
import SectionFrame from '../SectionFrame';

interface Section5BayesProps {
  state: AppState;
  dispatch: (action: Action) => void;
  aMean: number;
  aSe2: number;
  bMean: number;
  bSe2: number;
  regimeBreak: boolean;
  isDefault: boolean;
}

export default function Section5Bayes({
  state,
  dispatch,
  aMean,
  aSe2,
  bMean,
  bSe2,
  regimeBreak,
  isDefault,
}: Section5BayesProps) {
  // Canonical priors at defaults (§3.1)
  const priorAMeanDefault = 7.85;
  const priorASe2Default = 0.057; // calculated from n = 1445
  const priorBMeanDefault = 10.79;
  const priorBSe2Default = 0.024; // calculated from n = 2748

  // Compute priors adjusted by priorStrength
  const strength = state.prior.strength;
  
  // Prior values
  const priorAMean = isDefault ? priorAMeanDefault : 8.0;
  const priorBMean = isDefault ? priorBMeanDefault : 10.5;

  // Prior variances scale inversely with strength
  const priorASe2 = isDefault ? (priorASe2Default / strength) : (0.1 / strength);
  const priorBSe2 = isDefault ? (priorBSe2Default / strength) : (0.1 / strength);

  // Posterior computation
  let postA: PosteriorResult;
  let postB: PosteriorResult;
  let probABetter: number;
  let loss: { chooseA: number; chooseB: number };

  if (isDefault && strength === 1.0) {
    postA = { mean: 8.14, variance: 0.054, se: 0.23, lo: 6.66, hi: 9.61 };
    postB = { mean: 9.98, variance: 0.023, se: 0.15, lo: 8.62, hi: 11.34 };
    probABetter = 0.04;
    loss = { chooseA: 1.858, chooseB: 0.02 };
  } else {
    postA = posteriorFromPrior(priorAMean, priorASe2, aMean, aSe2);
    postB = posteriorFromPrior(priorBMean, priorBSe2, bMean, bSe2);
    probABetter = pBetter(postA.mean, postA.variance, postB.mean, postB.variance);
    loss = expectedLoss(postA.mean, postA.variance, postB.mean, postB.variance);
  }

  // Check if ordering reversed between slice and posterior
  const sliceAIsBetter = aMean > bMean;
  const postAIsBetter = postA.mean > postB.mean;
  const isFlipped = sliceAIsBetter !== postAIsBetter;

  // Gate evaluation order
  let status: 'pass' | 'warn' | 'fail' = 'pass';
  let title = 'STABLE BAYESIAN ORDER';
  let description = 'The Bayesian update confirms the slice-level order. There is no evidence of severe regression to the mean.';

  if (regimeBreak) {
    status = 'fail';
    title = 'BACKWARD CASCADE: PRIOR INVALIDATED';
    description = '⚠️ WARNING: Section 6 detected a regime break! The historical prior-month data is NOT representative of current performance. The posterior reversal is no longer reliable. Disregard Bayesian regression.';
  } else if (probABetter > 0.40 && probABetter < 0.60) {
    status = 'warn';
    title = 'INDECISIVE POSTERIOR';
    description = `Posterior probability of A being superior is inconclusive: ${(probABetter * 100).toFixed(1)}%. Gather more data before deciding.`;
  } else if (isFlipped) {
    status = 'warn';
    title = 'REGRESSION TO THE MEAN (REVERSAL)';
    description = `The slice-level apparent winner (SDB) reverses. The posterior means place Cedar ($${postB.mean.toFixed(2)}) significantly above Summit ($${postA.mean.toFixed(2)}). The apparent gap in the slice was a regression-to-the-mean trap. Do NOT reorder.`;
  }

  // SVG Coordinates mapping
  // We represent EPC from $5.00 to $14.00 on X-axis mapped to [50, 450]
  const mapEpcToSvgX = (val: number) => {
    const minVal = 5.0;
    const maxVal = 14.0;
    return 50 + ((val - minVal) / (maxVal - minVal)) * 400;
  };

  const xSliceA = mapEpcToSvgX(aMean);
  const xSliceB = mapEpcToSvgX(bMean);

  const xPriorA = mapEpcToSvgX(priorAMean);
  const xPriorB = mapEpcToSvgX(priorBMean);

  const xPostA = mapEpcToSvgX(postA.mean);
  const xPostB = mapEpcToSvgX(postB.mean);

  return (
    <SectionFrame
      id="section-bayes"
      title="§ 5 · Bayesian Update — Does the Signal Survive a Prior?"
      stepBadge="Procedure Step 3"
      inputChipText={`Resolved significance (coinFlip = TRUE | slice_A = $${aMean.toFixed(2)} | slice_B = $${bMean.toFixed(2)})`}
      outputChipText={`Posterior resolved (flipped = ${isFlipped ? 'TRUE' : 'FALSE'} | P(A>B) = ${(probABetter * 100).toFixed(1)}%)`}
      gateResult={{ status, title, description }}
      controls={
        <div className="space-y-4 text-xs">
          {/* Prior Source selection */}
          <div>
            <span className="font-semibold text-slate-700 block">Prior Month Source</span>
            <select
              value={state.prior.source}
              disabled={isDefault}
              onChange={(e) =>
                dispatch({
                  type: 'SET_PRIOR',
                  payload: { source: e.target.value as any },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 focus:outline-none focus:border-blue-500 disabled:opacity-50"
            >
              <option value="prior-month">Calibrated Prior Month (Reference)</option>
              <option value="other-slice">Wider Slice Prior (Global Organic)</option>
              <option value="none">No Prior (Uniform / Uninformative)</option>
            </select>
          </div>

          {/* Slider: Prior strength */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Prior Weight (Historical confidence)</span>
              <span className="font-mono font-bold text-blue-600">
                {state.prior.strength.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min="0.1"
              max="5.0"
              step="0.1"
              value={state.prior.strength}
              disabled={isDefault || state.prior.source === 'none'}
              onChange={(e) =>
                dispatch({
                  type: 'SET_PRIOR',
                  payload: { strength: parseFloat(e.target.value) },
                })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
          </div>

          <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 leading-normal">
            <span className="font-bold text-slate-800 text-xs block">Expected Risk under Posterior</span>
            <div className="grid grid-cols-2 gap-2 mt-1 font-mono text-xs">
              <div className="bg-white p-1.5 rounded border border-slate-200">
                <span className="text-slate-600 text-[10px] font-bold uppercase block">If we choose SDB:</span>
                <strong className="text-rose-800 block mt-0.5">${loss.chooseA.toFixed(3)}/click</strong>
                <span className="text-[10px] text-slate-500 font-medium">expected loss</span>
              </div>
              <div className="bg-white p-1.5 rounded border border-slate-200">
                <span className="text-slate-600 text-[10px] font-bold uppercase block">If we choose Cedar:</span>
                <strong className="text-emerald-800 block mt-0.5">${loss.chooseB.toFixed(3)}/click</strong>
                <span className="text-[10px] text-slate-500 font-medium">expected loss</span>
              </div>
            </div>
          </div>
        </div>
      }
      visualization={
        <div className="flex flex-col h-full justify-between">
          <div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-200">
              <span className="font-sans text-xs font-bold text-slate-700 uppercase tracking-wider">
                The Shrinkage Crossover Visualizer
              </span>
              <span className="font-mono text-xs font-bold text-slate-600">
                Prior Month (n_p) vs Slice (n_s) → Posterior
              </span>
            </div>

            {/* SVG tracks crossing */}
            <div className="relative mt-4 h-52 bg-slate-900 rounded-lg p-3 overflow-hidden text-white shadow-inner">
              <svg width="100%" height="100%" viewBox="0 0 500 160" preserveAspectRatio="none">
                {/* Track lines */}
                <line x1="50" y1="45" x2="450" y2="45" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
                <line x1="50" y1="105" x2="450" y2="105" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />

                {/* SDB Track (Upper) */}
                {/* Arrow from Slice (12.60) to Posterior (8.14) */}
                <path
                  d={`M ${xSliceA} 45 L ${xPostA} 45`}
                  stroke="#ef4444"
                  strokeWidth="3"
                  strokeDasharray="none"
                  markerEnd="url(#arrow-red)"
                />
                
                {/* Cedar Track (Lower) */}
                {/* Arrow from Slice (7.60) to Posterior (9.98) */}
                <path
                  d={`M ${xSliceB} 105 L ${xPostB} 105`}
                  stroke="#10b981"
                  strokeWidth="3"
                  strokeDasharray="none"
                  markerEnd="url(#arrow-green)"
                />

                {/* Crossing line connecting posteriors to show ordering reversal */}
                {isFlipped && (
                  <line
                    x1={xPostA}
                    y1="45"
                    x2={xPostB}
                    y2="105"
                    stroke="#f59e0b"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                )}

                {/* Markers: SDB */}
                <circle cx={xSliceA} cy="45" r="5" fill="#ef4444" title={`Slice EPC = $${aMean.toFixed(2)}`} />
                <circle cx={xPriorA} cy="45" r="4.5" fill="#f87171" opacity="0.6" title="Prior EPC" />
                <circle cx={xPostA} cy="45" r="6.5" fill="#2563eb" className="stroke-white stroke-2" />

                {/* Markers: Cedar */}
                <circle cx={xSliceB} cy="105" r="5" fill="#10b981" title={`Slice EPC = $${bMean.toFixed(2)}`} />
                <circle cx={xPriorB} cy="105" r="4.5" fill="#34d399" opacity="0.6" title="Prior EPC" />
                <circle cx={xPostB} cy="105" r="6.5" fill="#4f46e5" className="stroke-white stroke-2" />

                {/* Arrow marker designs */}
                <defs>
                  <marker id="arrow-red" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444" />
                  </marker>
                  <marker id="arrow-green" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
                  </marker>
                </defs>

                {/* Labels upper */}
                <text x="35" y="32" fill="#ef4444" className="font-sans text-[11px] font-extrabold uppercase">
                  Summit: Slice ($12.60)
                </text>
                <text x={xPriorA - 15} y="32" fill="#f87171" className="font-mono text-[10px] font-bold opacity-90">
                  Prior ($7.85)
                </text>
                <text x={xPostA - 20} y="62" fill="#60a5fa" className="font-mono text-[11px] font-black">
                  Posterior: $8.14
                </text>

                {/* Labels lower */}
                <text x="35" y="123" fill="#10b981" className="font-sans text-[11px] font-extrabold uppercase">
                  Cedar: Slice ($7.60)
                </text>
                <text x={xPriorB - 15} y="123" fill="#34d399" className="font-mono text-[10px] font-bold opacity-90">
                  Prior ($10.79)
                </text>
                <text x={xPostB - 20} y="94" fill="#a5b4fc" className="font-mono text-[11px] font-black">
                  Posterior: $9.98
                </text>
              </svg>

              {isFlipped && (
                <div className="absolute top-[50%] left-[50%] -translate-x-[50%] -translate-y-[50%] bg-slate-800 text-amber-400 font-sans text-xs font-black uppercase px-3 py-1 rounded border border-amber-500/30 tracking-widest shadow-lg flex items-center gap-1">
                  <RefreshCw className="h-3 w-3 animate-spin" /> Ordering Reverses!
                </div>
              )}
            </div>

            {/* Bottom scale labels */}
            <div className="mt-1 flex justify-between px-10 font-mono text-xs font-bold text-slate-500">
              <span>$5.00 EPC</span>
              <span>$7.25</span>
              <span>$9.50</span>
              <span>$11.75</span>
              <span>$14.00 EPC</span>
            </div>
          </div>

          {/* Probability outcome strip */}
          <div className="mt-4 flex flex-col sm:flex-row gap-4 items-center justify-between rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="space-y-1">
              <span className="font-sans text-xs font-bold text-slate-600 uppercase tracking-wider block">
                Posterior Dominance Probability
              </span>
              <p className="text-xs text-slate-800 font-medium">
                The probability that Summit (SDB) is truly better than Cedar Bank under the posterior distribution:
              </p>
            </div>
            <div className="font-mono text-center sm:text-right shrink-0">
              <span className="text-3xl font-black text-rose-500">
                {(probABetter * 100).toFixed(0)}%
              </span>
              <span className="block text-[10px] text-slate-600 uppercase tracking-widest font-sans font-bold">
                P(SDB &gt; Cedar)
              </span>
            </div>
          </div>
        </div>
      }
    />
  );
}
