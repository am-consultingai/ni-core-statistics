import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { AppState, Action } from '../../state/store';
import { BayesComparison, BayesEvidence, CANONICAL_PRIORS } from '../../kernel/bayes';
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
  bayes: BayesComparison;
  evidence: BayesEvidence;
  variant?: 'page' | 'explore';
  onExplore?: () => void;
}

/** A rendered fraction: numerator over denominator with a rule between. */
function Frac({ num, den }: { num: React.ReactNode; den: React.ReactNode }) {
  return (
    <span className="inline-flex flex-col items-center align-middle mx-1">
      <span className="px-1.5 pb-0.5">{num}</span>
      <span className="w-full border-t border-current" />
      <span className="px-1.5 pt-0.5">{den}</span>
    </span>
  );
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
  bayes,
  evidence,
  variant = 'page',
  onExplore,
}: Section5BayesProps) {
  const strength = state.prior.strength;
  const usePrior = bayes.usePrior;
  // Short partner names, used everywhere the numbers are concrete. Only the GENERAL formula
  // presentation keeps the anonymous H / E / theta symbols.
  const pA = state.slice.partnerA.split(' ')[0];
  const pB = state.slice.partnerB.split(' ')[0];

  // The slider is expressed in MONTHS OF HISTORY, which is what the user is actually
  // choosing; internally that is the prior-strength multiplier. 2 months = the real
  // window (March + April 2026) that produced the canonical prior.
  const BASE_MONTHS = 2;
  const historyMonths = strength * BASE_MONTHS;
  const histA = Math.round(CANONICAL_PRIORS.a.n * strength);
  const histB = Math.round(CANONICAL_PRIORS.b.n * strength);

  // No recomputation here — the posterior arrives already computed so that this section
  // and the page verdict can never disagree.
  const probABetter = bayes.probABetter;
  const flipped = bayes.flipped;
  const decisive = bayes.decisive;

  // Gate order matters: a regime break invalidates the prior outright; otherwise
  // indecision is tested BEFORE reversal.
  const gateResult = regimeBreak
    ? {
        status: 'fail' as const,
        title: 'BACKWARD CASCADE: PRIOR INVALIDATED',
        description:
          '§ 6 detected a regime break, so the history feeding this prior is not representative of the present. The posterior below — and any reversal it shows — cannot be trusted.',
      }
    : !usePrior
      ? {
          status: 'warn' as const,
          title: 'NO PRIOR APPLIED',
          description:
            'With no prior the posterior is just the thin slice again. Select a prior source to borrow strength from history.',
        }
      : probABetter > 0.4 && probABetter < 0.6
        ? {
            status: 'warn' as const,
            title: 'INDECISIVE POSTERIOR',
            description: `P(${pA} better) = ${(probABetter * 100).toFixed(1)}% — close to a coin-flip even after borrowing history. Hold and gather more data.`,
          }
        : flipped && decisive
          ? {
              status: 'fail' as const,
              title: 'REGRESSION TO THE MEAN (REVERSAL)',
              description: `Anchored on history the ordering reverses: P(${pA} better) = ${(probABetter * 100).toFixed(1)}%. The apparent slice win was regression to the mean. Do NOT reorder.`,
            }
          : {
              status: 'pass' as const,
              title: 'ORDERING HOLDS',
              description: `The posterior preserves the slice ordering, P(${pA} better) = ${(probABetter * 100).toFixed(1)}%. A defensible case to act — size the impact first.`,
            };

  return (
    <SectionFrame
      id="section-bayes"
      title="§ 5 · Bayesian Update — Does the Signal Survive a Prior?"
      stepBadge="Procedure Step 3"
      variant={variant}
      onExplore={onExplore}
      exploreHint="Add or remove months of history and watch the prior pull the thin slice back — sometimes reversing the ranking."
      inputChipText={`Slice estimates in (${pA} = $${aMean.toFixed(2)}, ${pB} = $${bMean.toFixed(2)})`}
      outputChipText={`Posterior resolved (flipped = ${flipped ? 'TRUE' : 'FALSE'} | P(${pA}>${pB}) = ${(probABetter * 100).toFixed(1)}%)`}
      gateResult={gateResult}
      controls={
        <div className="space-y-4 text-xs">
          <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-2.5">
            <span className="font-semibold text-slate-700">Prior = this partner&rsquo;s history</span>
            <p className="mt-1 text-[10px] leading-snug text-slate-600">
              Each partner&rsquo;s own past click-outs in this channel, before the drill-down month.
              That is the only prior used — no assumptions are invented.
            </p>
          </div>

          <div className="border-t border-slate-100 pt-2">
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">History included</span>
              <span className="font-mono font-bold text-blue-600">
                {historyMonths.toFixed(1)} months
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="6"
              step="0.5"
              value={historyMonths}
              onChange={(e) =>
                dispatch({
                  type: 'SET_PRIOR',
                  payload: { strength: parseFloat(e.target.value) / BASE_MONTHS },
                })
              }
              className="mt-1 w-full accent-blue-600"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500">
              <span>
                {state.slice.partnerA.split(' ')[0]}: {histA.toLocaleString()} clicks
              </span>
              <span>
                {state.slice.partnerB.split(' ')[0]}: {histB.toLocaleString()} clicks
              </span>
            </div>
            <p className="mt-1 text-[10px] leading-snug text-slate-400">
              More history makes the prior more certain, so this month&rsquo;s thin slice moves the
              answer less. {BASE_MONTHS.toFixed(1)} months is the real window (Mar&ndash;Apr 2026).
            </p>
          </div>

          {regimeBreak && (
            <div className="flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <p className="text-[10px] leading-snug text-amber-800">
                § 6 detected a regime break — the history feeding this prior may not represent the
                present.
              </p>
            </div>
          )}
        </div>
      }
      visualization={
        <div className="flex flex-col gap-4">
          {/* ---- THE THEOREM, THREE ALIGNED ROWS ---- */}
          <div className="rounded-lg border border-slate-300 bg-slate-900 p-4 text-slate-100">
            <span className="block font-sans text-[10px] font-bold uppercase tracking-wider text-slate-400">
              The question
            </span>
            <p className="mt-1 font-sans text-[13px] leading-snug text-slate-200">
              What is the probability that <strong className="text-blue-300">{state.slice.partnerA}</strong>{' '}
              is truly better than <strong className="text-emerald-300">{state.slice.partnerB}</strong>,
              given what we saw this month?
            </p>

            <div className="mt-4 space-y-3 overflow-x-auto">
              {/* row 1 — the general formula */}
              <div className="flex min-w-max items-center gap-x-2 font-mono text-sm">
                <span className="w-16 shrink-0 font-sans text-[9px] uppercase text-slate-500">general</span>
                <span className="text-amber-300">P(H | E)</span>
                <span className="text-slate-400">=</span>
                <Frac
                  num={
                    <span>
                      <span className="text-blue-300">P(E | H)</span> ·{' '}
                      <span className="text-emerald-300">P(H)</span>
                    </span>
                  }
                  den={<span className="text-slate-400">P(E)</span>}
                />
              </div>

              {/* row 2 — our words */}
              <div className="flex min-w-max items-center gap-x-2 font-mono text-[11px]">
                <span className="w-16 shrink-0 font-sans text-[9px] uppercase text-slate-500">ours</span>
                <span className="text-amber-300">P({pA} better | this month)</span>
                <span className="text-slate-400">=</span>
                <Frac
                  num={
                    <span>
                      <span className="text-blue-300">P(this month | {pA} better)</span> ·{' '}
                      <span className="text-emerald-300">P({pA} better)</span>
                    </span>
                  }
                  den={<span className="text-slate-400">P(this month)</span>}
                />
              </div>

              {/* row 3 — the numbers */}
              <div className="flex min-w-max items-center gap-x-2 font-mono text-sm">
                <span className="w-16 shrink-0 font-sans text-[9px] uppercase text-slate-500">numbers</span>
                <span className="font-bold text-amber-300">
                  {(evidence.pHgivenE * 100).toFixed(1)}%
                </span>
                <span className="text-slate-400">=</span>
                {usePrior ? (
                  <Frac
                    num={
                      <span>
                        <span className="text-blue-300">{evidence.pEgivenH.toFixed(6)}</span> ·{' '}
                        <span className="text-emerald-300">{evidence.pH.toFixed(6)}</span>
                      </span>
                    }
                    den={<span className="text-slate-400">{evidence.pE.toFixed(6)}</span>}
                  />
                ) : (
                  <span className="text-slate-400">— select a prior —</span>
                )}
              </div>
            </div>
          </div>

          {/* ---- THE FOUR TERMS ---- */}
          {usePrior && (
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <span className="mb-2 block font-sans text-[10px] font-bold uppercase tracking-wider text-slate-500">
                What each number means (see the frame for how each is computed)
              </span>
              <table className="w-full font-mono text-[11px]">
                <tbody>
                  <tr className="border-b border-slate-100">
                    <td className="py-1 pr-2 text-emerald-700 whitespace-nowrap">P({pA} ahead)</td>
                    <td className="py-1 pr-2 font-bold text-slate-900">{evidence.pH.toFixed(6)}</td>
                    <td className="py-1 font-sans text-slate-600">
                      Before this month, history alone put {pA} ahead only{' '}
                      {(evidence.pH * 100).toFixed(2)}% of the time
                    </td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1 pr-2 text-blue-700 whitespace-nowrap">P(month | {pA})</td>
                    <td className="py-1 pr-2 font-bold text-slate-900">
                      {evidence.pEgivenH.toFixed(6)}
                    </td>
                    <td className="py-1 font-sans text-slate-600">
                      Chance of seeing this month if {pA} really earns more
                    </td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1 pr-2 text-slate-500 whitespace-nowrap">P(month | {pB})</td>
                    <td className="py-1 pr-2 font-bold text-slate-900">
                      {evidence.pEgivenNotH.toFixed(6)}
                    </td>
                    <td className="py-1 font-sans text-slate-600">
                      Chance of seeing this month if {pB} really earns more
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 pr-2 text-slate-500 whitespace-nowrap">P(this month)</td>
                    <td className="py-1 pr-2 font-bold text-slate-900">{evidence.pE.toFixed(6)}</td>
                    <td className="py-1 font-sans text-slate-600">
                      Both cases added together:{' '}
                      {evidence.pEgivenH.toFixed(6)} × {evidence.pH.toFixed(4)} +{' '}
                      {evidence.pEgivenNotH.toFixed(6)} × {(1 - evidence.pH).toFixed(4)}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* odds takeaway */}
              <div className="mt-3 rounded border border-amber-200 bg-amber-50 p-2.5 font-sans text-[11px] leading-relaxed text-slate-700">
                This month is{' '}
                <strong>{evidence.likelihoodRatio.toFixed(1)}× more likely</strong> if {pA} is truly
                better — real evidence in {pA}&rsquo;s favour. But history started {pA} at{' '}
                <strong>1-to-{evidence.priorOddsAgainst.toFixed(0)}</strong> against, so the
                evidence only moves it to{' '}
                <strong>1-to-{evidence.postOddsAgainst.toFixed(0)}</strong> — which is{' '}
                <strong className="text-rose-700">{(evidence.pHgivenE * 100).toFixed(1)}%</strong>.
                <div className="mt-1.5 font-mono text-[10px] text-slate-500">
                  posterior odds = prior odds × evidence &nbsp;→&nbsp; 1:
                  {evidence.postOddsAgainst.toFixed(0)} = 1:
                  {evidence.priorOddsAgainst.toFixed(0)} × {evidence.likelihoodRatio.toFixed(1)}
                </div>
              </div>
            </div>
          )}

        </div>
      }
    />
  );
}
