import { AppState, Action } from '../../state/store';
import { welchT, mannWhitneyU, cohensD, TestResult } from '../../kernel/tests';
import { DiffCIResult } from '../../kernel/bootstrap';
import SectionFrame from '../SectionFrame';

interface Section3SignificanceProps {
  state: AppState;
  dispatch: (action: Action) => void;
  aValues: number[];
  aClusters: string[];
  bValues: number[];
  bClusters: string[];
  isDefault: boolean;
  bootstrapCI: DiffCIResult | null;
  bootstrapRunning: boolean;
  bootstrapStale: boolean;
  onRunBootstrap: () => void;
  variant?: 'page' | 'explore';
  onExplore?: () => void;
}

export default function Section3Significance({
  state,
  dispatch,
  aValues,
  bValues,
  isDefault,
  bootstrapCI,
  bootstrapRunning,
  bootstrapStale,
  onRunBootstrap,
  variant = 'page',
  onExplore,
}: Section3SignificanceProps) {
  // These are cheap (<1.5 ms combined) so they stay synchronous. The bootstrap is not
  // computed here — it costs ~86 ms at nBoot=1000, so it arrives as a prop from a worker.
  // Always computed. The default dataset is now the real slice, so these come out at the
  // canonical values on their own (Welch p = 0.03339, MW p = 0.611, d = 0.193) — verified
  // against the reference implementation. The old hardcoded branch also carried a fabricated
  // U statistic that did not match what the kernel produces.
  const tResult: TestResult = welchT(aValues, bValues);
  const mwResult: TestResult = mannWhitneyU(aValues, bValues);
  const dVal: number = cohensD(aValues, bValues);

  const meanA = tResult.meanA;
  const meanB = tResult.meanB;
  const observedDiff = meanA - meanB;
  const alpha = 1 - state.test.ciLevel;

  // Undefined until the bootstrap has actually been run — never guess a verdict.
  const isCoinFlip = bootstrapCI ? bootstrapCI.diffLo <= 0 && bootstrapCI.diffHi >= 0 : null;

  const gateResult =
    isCoinFlip === null
      ? {
          status: 'warn' as const,
          title: 'NOT YET COMPUTED',
          description:
            'The cluster bootstrap has not been run for the current parameters. Run it to resolve this gate — the interval, not the p-value, is what decides whether this is a coin-flip.',
        }
      : {
          status: (isCoinFlip ? 'fail' : 'pass') as 'fail' | 'pass',
          title: isCoinFlip ? 'INDECISIVE (COIN-FLIP)' : 'SIGNIFICANT SIGNAL',
          description: isCoinFlip
            ? `The confidence interval [${bootstrapCI!.diffLo.toFixed(3)}, +${bootstrapCI!.diffHi.toFixed(
                3
              )}] straddles zero. We cannot rule out random chance as the driver of the apparent EPC gap. Do NOT reorder. Gather a prior to run a Bayesian update.`
            : `The difference interval clears zero. The observed gap represents a genuine statistical signal. Size the profit impact next.`,
        };

  // One row per test, in the order the procedure reads them.
  const results = [
    {
      name: "Welch's t-test",
      basis: 'compares means · assumes normality',
      stat: `t = ${tResult.statistic.toFixed(2)}`,
      p: tResult.pValue,
      verdict: tResult.pValue < alpha ? 'significant' : 'not significant',
      warn: 'Invalid at this skew — reported only to show what the naive path would conclude.',
      accent: 'amber' as const,
    },
    {
      name: 'Mann–Whitney U',
      basis: 'compares ranks · no distribution assumed',
      stat: `U = ${Math.round(mwResult.statistic).toLocaleString()}`,
      p: mwResult.pValue,
      verdict: mwResult.pValue < alpha ? 'significant' : 'not significant',
      warn: 'Valid for this shape, but assumes independent rows — clicks share visits.',
      accent: 'teal' as const,
    },
  ];

  return (
    <SectionFrame
      id="section-significance"
      title="§ 3 · Significance — Is the Difference Real?"
      stepBadge="Procedure Step 2"
      variant={variant}
      onExplore={onExplore}
      exploreHint="Change the true effect, sample size, or clustering — and see whether the difference survives a cluster-aware bootstrap."
      inputChipText={`Independence checked (rows = ${aValues.length + bValues.length})`}
      outputChipText={`Significance resolved (coinFlip = ${
        isCoinFlip === null ? 'PENDING' : isCoinFlip ? 'TRUE' : 'FALSE'
      })`}
      gateResult={gateResult}
      controls={
        <div className="space-y-4 text-xs">
          {/* On the page this block runs the worker bootstrap; inside the explore frame the CI
              is recomputed live on every change, so the manual runner is hidden there. */}
          {variant === 'page' && (
          <div className="rounded-md border border-blue-200 bg-blue-50/60 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">Cluster bootstrap CI</span>
              <button
                onClick={onRunBootstrap}
                disabled={bootstrapRunning}
                className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {bootstrapRunning ? 'Running…' : bootstrapCI ? 'Re-run' : 'Run'}
              </button>
            </div>
            <p className="mt-1 text-[10px] leading-snug text-slate-500">
              {bootstrapRunning
                ? `${state.test.nBoot} resamples in a worker…`
                : !bootstrapCI
                  ? 'Not yet run — this gate is unresolved until you run it.'
                  : bootstrapStale
                    ? 'Parameters changed since the last run — re-run to update.'
                    : `${state.test.nBoot} resamples · seed ${state.seed + 303}`}
            </p>
            {bootstrapStale && !bootstrapRunning && (
              <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-800">
                stale
              </span>
            )}
          </div>
          )}

          {/* True effect */}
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
              onChange={(e) =>
                dispatch({ type: 'SET_TEST', payload: { trueEffect: parseFloat(e.target.value) } })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
            <p className="mt-0.5 text-[10px] text-slate-400">
              Ground truth. Set it to 0 and any &ldquo;significant&rdquo; result is a false positive.
            </p>
          </div>

          {/* Cluster switch */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <div>
              <span className="font-semibold text-slate-700">Cluster-Aware Bootstrap</span>
              <p className="text-[10px] text-slate-400 mt-0.5">Resample whole visits, not raw rows</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={state.test.cluster}
                  onChange={(e) => dispatch({ type: 'SET_TEST', payload: { cluster: e.target.checked } })}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {/* Bootstrap reps */}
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
              onChange={(e) =>
                dispatch({ type: 'SET_TEST', payload: { nBoot: parseInt(e.target.value) } })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
          </div>

          {/* Confidence level */}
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
              onChange={(e) =>
                dispatch({ type: 'SET_TEST', payload: { ciLevel: parseFloat(e.target.value) } })
              }
              className="mt-1 w-full accent-blue-600 disabled:opacity-50"
            />
            <p className="mt-0.5 text-[10px] text-amber-600">
              Lowering this widens what counts as &ldquo;confident&rdquo;. It changes your error
              rate, not the evidence.
            </p>
          </div>
        </div>
      }
      visualization={
        <div className="flex flex-col gap-4">
          {/* ---- THE RESULTS: first thing in the section ---- */}
          <div>
            <div className="flex items-baseline justify-between border-b border-slate-200 pb-2">
              <span className="font-sans text-xs font-bold uppercase tracking-wider text-slate-700">
                Test results
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                observed gap{' '}
                <strong className="text-slate-800">
                  {observedDiff >= 0 ? '+' : ''}${observedDiff.toFixed(2)}
                </strong>{' '}
                · α = {alpha.toFixed(2)}
              </span>
            </div>

            <div className="mt-3 space-y-2">
              {results.map((r) => {
                const sig = r.p < alpha;
                return (
                  <div
                    key={r.name}
                    className={`rounded-lg border p-3 ${
                      r.accent === 'amber'
                        ? 'border-amber-200 bg-amber-50/50'
                        : 'border-teal-200 bg-teal-50/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-sans text-sm font-bold text-slate-800">{r.name}</span>
                        <span className="ml-2 font-mono text-[10px] text-slate-500">{r.basis}</span>
                      </div>
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-[11px] text-slate-600">{r.stat}</span>
                        <span className="font-mono text-lg font-extrabold text-slate-900">
                          p = {r.p < 0.0001 ? r.p.toExponential(1) : r.p.toFixed(4)}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-sans text-[10px] font-bold uppercase ${
                            sig ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {r.verdict}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1.5 text-[10px] leading-snug text-slate-500">{r.warn}</p>
                  </div>
                );
              })}

              {/* The interval — what actually decides the gate */}
              <div className="rounded-lg border-2 border-blue-300 bg-blue-50/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-sans text-sm font-bold text-slate-800">
                      {state.test.cluster ? 'Cluster bootstrap' : 'Row bootstrap'} interval
                    </span>
                    <span className="ml-2 font-mono text-[10px] text-slate-500">
                      estimates the mean gap · makes no shape assumption
                    </span>
                  </div>
                  {bootstrapCI ? (
                    <span className="font-mono text-lg font-extrabold text-blue-800">
                      [{bootstrapCI.diffLo.toFixed(2)}, {bootstrapCI.diffHi >= 0 ? '+' : ''}
                      {bootstrapCI.diffHi.toFixed(2)}]
                    </span>
                  ) : (
                    <button
                      onClick={onRunBootstrap}
                      disabled={bootstrapRunning}
                      className="rounded bg-blue-600 px-3 py-1 font-sans text-[11px] font-bold text-white hover:bg-blue-700 disabled:bg-slate-300"
                    >
                      {bootstrapRunning ? 'Running…' : 'Run bootstrap'}
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-[10px] leading-snug text-slate-600">
                  <strong>This is the one the procedure acts on.</strong> Valid for skewed,
                  zero-inflated data, and cluster-aware when the toggle is on.
                </p>
              </div>
            </div>
          </div>

          {/* ---- HOW THE RESULT DRIVES THE DECISION ---- */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-700">
            <span className="mb-1 block font-sans text-xs font-bold uppercase tracking-wider text-slate-700">
              How this decides
            </span>
            {isCoinFlip === null ? (
              <>
                Two p-values disagree:{' '}
                <span className="font-mono">
                  Welch {tResult.pValue.toFixed(3)} vs Mann–Whitney {mwResult.pValue.toFixed(3)}
                </span>
                . A p-value alone cannot settle it, because each test asks a different question.
                Run the bootstrap interval — <strong>whether it contains zero</strong> is what
                resolves this gate.
              </>
            ) : isCoinFlip ? (
              <>
                The interval{' '}
                <span className="font-mono">
                  [{bootstrapCI!.diffLo.toFixed(2)}, {bootstrapCI!.diffHi.toFixed(2)}]
                </span>{' '}
                <strong>contains zero</strong>, so &ldquo;no difference&rdquo; remains a plausible
                explanation of the {observedDiff >= 0 ? '+' : ''}${observedDiff.toFixed(2)} gap. That
                is a <strong>coin-flip</strong> — the honest verdict is not &ldquo;there is no
                effect&rdquo;, it is &ldquo;this data cannot tell us&rdquo;. Note Welch reports{' '}
                <span className="font-mono">p = {tResult.pValue.toFixed(3)}</span>
                {tResult.pValue < alpha
                  ? ' — significant, and wrong, because a t-test is invalid on this shape.'
                  : '.'}{' '}
                The procedure does not stop here: it brings in a prior next.
              </>
            ) : (
              <>
                The interval{' '}
                <span className="font-mono">
                  [{bootstrapCI!.diffLo.toFixed(2)}, {bootstrapCI!.diffHi.toFixed(2)}]
                </span>{' '}
                <strong>excludes zero</strong>, so the gap survives a method that makes no
                distributional assumption. That is a real slice difference — but size the profit
                impact before acting on it.
              </>
            )}
          </div>

          {/* Effect size, secondary */}
          <div className="grid grid-cols-2 gap-3 font-mono text-xs">
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <span className="block font-sans text-[10px] font-bold uppercase text-slate-500">
                Cohen&apos;s d
              </span>
              <span className="text-base font-bold text-slate-900">{dVal.toFixed(3)}</span>
              <span className="ml-1 text-[10px] text-slate-500">
                {Math.abs(dVal) < 0.2 ? 'negligible' : Math.abs(dVal) < 0.5 ? 'small' : 'moderate'}
              </span>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <span className="block font-sans text-[10px] font-bold uppercase text-slate-500">
                Mean gap
              </span>
              <span className="text-base font-bold text-slate-900">
                ${observedDiff.toFixed(3)}
              </span>
              <span className="ml-1 text-[10px] text-slate-500">
                {meanA.toFixed(2)} vs {meanB.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      }
    />
  );
}
