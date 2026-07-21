import { CheckCircle2, XCircle, AlertTriangle, ShieldCheck, HelpCircle } from 'lucide-react';
import { AppState } from '../../state/store';
import { ShapeStats } from '../../kernel/shape';
import { ClusterStats } from '../../kernel/cluster';

interface Section8SynthesisProps {
  state: AppState;
  shapeStats: ShapeStats;
  clusterStats: ClusterStats;
  isDefault: boolean;
  isCoinFlip: boolean;
  isFlipped: boolean;
  probABetter: number;
}

export default function Section8Synthesis({
  state,
  shapeStats,
  clusterStats,
  isDefault,
  isCoinFlip,
  isFlipped,
  probABetter,
}: Section8SynthesisProps) {
  // Compute the branched verdict based on parameter state (§5.8)
  const isDecisive = probABetter >= 0.90 || probABetter <= 0.10;

  let verdictTitle = '';
  let verdictClass = '';
  let verdictDescription = '';

  if (isCoinFlip && isFlipped && isDecisive) {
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
    verdictDescription = 'The observed slice difference is statistically significant and robust to visit clustering. Size the profit impact on channel-by-platform budgets before reordering.';
  }

  return (
    <section className="relative w-full border border-slate-200 bg-white p-6 shadow-sm rounded-xl md:p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-xl font-bold tracking-tight text-slate-800 md:text-2xl">
          § 8 · Synthesis & The Honesty Gate
        </h2>
        <span className="self-start rounded bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-slate-600 uppercase sm:self-auto">
          Synthesis
        </span>
      </div>

      {/* Five Gates summary strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {/* Gate 1 & 2: Shape */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-700 block font-black">1. Shape</span>
          <div className="flex items-center gap-1.5 font-bold text-xs text-amber-800">
            <AlertTriangle className="h-4 w-4" /> Risky Skew ({shapeStats.skew.toFixed(1)})
          </div>
          <p className="text-xs text-slate-800 font-semibold leading-normal">Mean is vulnerable to whales.</p>
        </div>

        {/* Gate 3: Effective N */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-700 block font-black">2. Clustered N</span>
          <div className="flex items-center gap-1.5 font-bold text-xs text-amber-800">
            <AlertTriangle className="h-4 w-4" /> Deff &gt; 1.05 ({clusterStats.deff.toFixed(2)})
          </div>
          <p className="text-xs text-slate-800 font-semibold leading-normal">Rows share visits. n is overstated.</p>
        </div>

        {/* Gate 4: Significance */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-700 block font-black">3. Significance</span>
          <div className="flex items-center gap-1.5 font-bold text-xs text-rose-800">
            <XCircle className="h-4 w-4" /> Coin-Flip
          </div>
          <p className="text-xs text-slate-800 font-semibold leading-normal">Confidence interval contains zero.</p>
        </div>

        {/* Gate 5: Bayes */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-700 block font-black">4. Bayesian</span>
          <div className="flex items-center gap-1.5 font-bold text-xs text-rose-800">
            <XCircle className="h-4 w-4" /> Reverses Order
          </div>
          <p className="text-xs text-slate-800 font-semibold leading-normal">Prior reverses the apparent winner.</p>
        </div>

        {/* Gate 6: Trend */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-700 block font-black">5. Seasonality</span>
          <div className="flex items-center gap-1.5 font-bold text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4" /> Valid Prior
          </div>
          <p className="text-xs text-slate-800 font-semibold leading-normal">No regime break detected in May.</p>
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

      {/* Gut check contrast */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 space-y-2">
        <h4 className="font-sans text-xs font-bold uppercase tracking-widest text-slate-600">
          Your Intuition vs Analytical Discipline
        </h4>
        <div className="flex items-start gap-4">
          <div className="font-mono text-xs space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-semibold">Your Initial Gut Answer:</span>
              <strong className="text-slate-900 font-bold">
                {state.userGutAnswer === 'reorder'
                  ? 'Yes, reorder ($12.60 vs $7.60)'
                  : state.userGutAnswer === 'dont'
                  ? 'No, hold (noise / thin slice)'
                  : 'Not answered'}
              </strong>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-semibold">Rigorous Procedure Output:</span>
              <strong className="text-rose-600 font-bold uppercase">{verdictTitle}</strong>
            </div>
          </div>
        </div>
        {state.userGutAnswer === 'reorder' && (
          <p className="text-xs text-slate-800 font-semibold italic pt-1.5 border-t border-slate-200 leading-relaxed">
            * The standard t-test p = 0.033 tricked you! This is the core trap. Apparent gaps in thin slices are statistical artifacts of heavy tails and clustered visits. The procedure saved you from shipping a harmful layout shift.
          </p>
        )}
        {state.userGutAnswer === 'dont' && (
          <p className="text-xs text-slate-800 font-semibold italic pt-1.5 border-t border-slate-200 leading-relaxed">
            * Excellent! Your statistical discipline was spot on. You correctly suspected that apparent local gaps in directory slices are usually thin-slice coin flips.
          </p>
        )}
      </div>

      {/* Unconditional Honesty Gate: What we did NOT establish */}
      <div className="rounded-xl border border-slate-900/10 bg-slate-900 text-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-2 text-rose-400">
          <HelpCircle className="h-5 w-5" />
          <h4 className="font-sans text-xs font-black uppercase tracking-widest text-rose-400">
            Crucial: What We Did NOT Establish
          </h4>
        </div>
        
        <p className="text-xs text-slate-300 leading-relaxed">
          As professional analysts, we must explicitly state the boundaries of our conclusions. This procedure did <strong>not</strong> establish:
        </p>

        <ul className="list-disc pl-5 text-xs text-slate-300 space-y-2 leading-relaxed">
          <li>
            <strong className="text-white">Causality:</strong> The data analyzed is purely observational. There is no controlled random assignment (A/B testing). Because position is assigned deterministically by auction parameters, we cannot declare that moving partner Cedar to position 2 will result in a $12.60 EPC.
          </li>
          <li>
            <strong className="text-white">Cost Attribution:</strong> CPV (Cost Per Visit) is recorded as a macro cell aggregate. We cannot trace the exact cost of individual clicks or attribute a single search clickouts CPC back to a single visitor's journey.
          </li>
          <li>
            <strong className="text-white">Stability:</strong> Slice metrics change month-by-month as competitor auctions shift. What holds in May 2026 may represent transient seasonal noise. Always run a holdout test to confirm long-term system stability before executing structural bidding changes.
          </li>
        </ul>
      </div>
    </section>
  );
}
