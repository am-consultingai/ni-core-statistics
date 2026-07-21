import { CheckCircle2, XCircle, AlertTriangle, ShieldCheck, HelpCircle } from 'lucide-react';
import { AppState } from '../../state/store';
import { ShapeStats } from '../../kernel/shape';
import { ClusterStats } from '../../kernel/cluster';

interface Section8SynthesisProps {
  state: AppState;
  shapeStats: ShapeStats;
  clusterStats: ClusterStats;
  isDefault: boolean;
  isCoinFlip: boolean | null;
  isFlipped: boolean;
  probABetter: number;
  regimeBreak: boolean;
}

export default function Section8Synthesis({
  state,
  shapeStats,
  clusterStats,
  isDefault,
  isCoinFlip,
  isFlipped,
  probABetter,
  regimeBreak,
}: Section8SynthesisProps) {
  // Compute the branched verdict based on parameter state (§5.8)
  const isDecisive = probABetter >= 0.90 || probABetter <= 0.10;
  const pending = isCoinFlip === null;

  let verdictTitle = '';
  let verdictClass = '';
  let verdictDescription = '';

  if (pending) {
    // The bootstrap decides the coin-flip gate. Until it has been run there is no verdict —
    // previously `null` fell through as falsy and asserted "REAL ADVANTAGE (ACT)", i.e. the
    // strongest possible conclusion drawn from a test that had never executed.
    verdictTitle = 'AWAITING BOOTSTRAP';
    verdictClass = 'border-slate-300 bg-slate-50 text-slate-700';
    verdictDescription =
      'The cluster bootstrap has not been run for the current parameters, so the significance gate is unresolved. Run it in § 3 — no recommendation can be made before it completes.';
  } else if (isCoinFlip && isFlipped && isDecisive) {
    verdictTitle = 'DO NOT REORDER';
    verdictClass = 'border-rose-200 bg-rose-50 text-rose-900';
    verdictDescription = 'The apparent Summit EPC advantage ($12.60 vs $7.60) is a thin-slice coin-flip. Regression to the mean reverses the ordering in history, placing Cedar Bank ahead on the posterior. Keep the original order.';
  } else if (isCoinFlip && !isDecisive) {
    verdictTitle = 'HOLD (INDECISIVE)';
    verdictClass = 'border-amber-200 bg-amber-50 text-amber-900';
    verdictDescription = 'The slice-level data is a coin-flip, and even with the historical prior, the posterior remains indecisive. Do NOT reorder. Hold, and gather more data.';
  } else if (isCoinFlip && isDecisive && !isFlipped) {
    verdictTitle = 'ACT ON THE POSTERIOR';
    verdictClass = 'border-blue-200 bg-blue-50 text-blue-900';
    verdictDescription = 'The slice alone is too thin to conclude, but the historical prior is extremely strong and decisive, preserving the order. Size the economic impact before moving.';
  } else {
    // !isCoinFlip
    verdictTitle = 'REAL ADVANTAGE (ACT)';
    verdictClass = 'border-emerald-200 bg-emerald-50 text-emerald-900';
    verdictDescription = 'The observed slice difference is statistically significant and robust to visit clustering. A defensible case to act — confirm with a holdout before rolling it out.';
  }

  return (
    <section id="section-synthesis" className="relative w-full border border-slate-200 bg-white p-6 shadow-sm rounded-xl md:p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-xl font-bold tracking-tight text-slate-800 md:text-2xl">
          § 8 · Synthesis & The Honesty Gate
        </h2>
        <span className="self-start rounded bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-slate-600 uppercase sm:self-auto">
          Synthesis
        </span>
      </div>

      {/* Five gate summary strip (all reactive) */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {/* Gate 1: Shape */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-700 block font-black">1. Shape</span>
          <div className={`flex items-center gap-1.5 font-bold text-xs ${Math.abs(shapeStats.skew) > 1 ? 'text-amber-800' : 'text-emerald-800'}`}>
            {Math.abs(shapeStats.skew) > 1 ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            {Math.abs(shapeStats.skew) > 1 ? 'Risky Skew' : 'Skew OK'} ({shapeStats.skew.toFixed(1)})
          </div>
          <p className="text-xs text-slate-800 font-semibold leading-normal">
            {Math.abs(shapeStats.skew) > 1 ? 'Mean is vulnerable to whales.' : 'Mean is a usable summary.'}
          </p>
        </div>

        {/* Gate 2: Effective N */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-700 block font-black">2. Clustered N</span>
          <div className={`flex items-center gap-1.5 font-bold text-xs ${clusterStats.deff > 1.05 ? 'text-amber-800' : 'text-emerald-800'}`}>
            {clusterStats.deff > 1.05 ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            Deff {clusterStats.deff > 1.05 ? '>' : '\u2264'} 1.05 ({clusterStats.deff.toFixed(2)})
          </div>
          <p className="text-xs text-slate-800 font-semibold leading-normal">
            {clusterStats.deff > 1.05 ? 'Rows share visits. n is overstated.' : 'Rows are effectively independent.'}
          </p>
        </div>

        {/* Gate 3: Significance */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-700 block font-black">3. Significance</span>
          <div className={`flex items-center gap-1.5 font-bold text-xs ${pending ? 'text-slate-500' : isCoinFlip ? 'text-rose-800' : 'text-emerald-800'}`}>
            {pending ? <HelpCircle className="h-4 w-4" /> : isCoinFlip ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            {pending ? 'Not run' : isCoinFlip ? 'Coin-Flip' : 'Clears zero'}
          </div>
          <p className="text-xs text-slate-800 font-semibold leading-normal">
            {pending ? 'Bootstrap not yet run.' : isCoinFlip ? 'Confidence interval contains zero.' : 'Interval excludes zero.'}
          </p>
        </div>

        {/* Gate 4: Bayes */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-700 block font-black">4. Bayesian</span>
          <div className={`flex items-center gap-1.5 font-bold text-xs ${isFlipped ? 'text-rose-800' : 'text-emerald-800'}`}>
            {isFlipped ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            {isFlipped ? 'Reverses Order' : 'Order Holds'} ({(probABetter * 100).toFixed(1)}%)
          </div>
          <p className="text-xs text-slate-800 font-semibold leading-normal">
            {isFlipped ? 'Prior reverses the apparent winner.' : 'Prior preserves the slice ordering.'}
          </p>
        </div>

        {/* Gate 5: Trend */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-700 block font-black">5. Seasonality</span>
          <div className={`flex items-center gap-1.5 font-bold text-xs ${regimeBreak ? 'text-rose-800' : 'text-emerald-800'}`}>
            {regimeBreak ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            {regimeBreak ? 'Prior Invalidated' : 'Valid Prior'}
          </div>
          <p className="text-xs text-slate-800 font-semibold leading-normal">
            {regimeBreak ? 'Regime break — history is not representative.' : 'No regime break detected.'}
          </p>
        </div>
      </div>

      {/* Final Assembled Verdict Card */}
      <div className={`rounded-xl border p-6 space-y-3 shadow-sm ${verdictClass}`}>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 shrink-0" />
          <h3 className="font-display text-lg font-black tracking-wider uppercase">
            Final Verdict: {verdictTitle}
          </h3>
        </div>
        <p className="font-sans text-sm leading-relaxed font-semibold opacity-90">
          {verdictDescription}
        </p>
      </div>

    </section>
  );
}
