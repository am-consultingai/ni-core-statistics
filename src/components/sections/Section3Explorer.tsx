import { useReducer, useMemo } from 'react';
import { appReducer, INITIAL_STATE } from '../../state/store';
import { deriveAll } from '../../state/derive';
import { clusterBootstrapDiffCI, rowBootstrapDiffCI } from '../../kernel/bootstrap';
import ExploreModal from '../ExploreModal';
import Section3Significance from './Section3Significance';

/**
 * The interactive frame for § 3. Owns a LOCAL copy of state seeded from the canonical
 * defaults, so exploring here never disturbs the static page behind it. The bootstrap is
 * cheap on this slice (~500 reps over ~760 rows) so it runs live rather than behind a button.
 */
export default function Section3Explorer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);
  const d = useMemo(() => deriveAll(state), [state]);

  const REPS = 500;
  const ci = useMemo(() => {
    if (state.test.cluster) {
      return clusterBootstrapDiffCI(d.aVals, d.aCls, d.bVals, d.bCls, REPS, state.seed + 303, state.test.ciLevel);
    }
    return rowBootstrapDiffCI(d.aVals, d.bVals, REPS, state.seed + 303, state.test.ciLevel);
  }, [d.aVals, d.aCls, d.bVals, d.bCls, state.test.cluster, state.test.ciLevel, state.seed]);

  const dirty = JSON.stringify(state) !== JSON.stringify(INITIAL_STATE);

  // Canonical reference vs current, for the delta panel.
  const canon = useMemo(() => {
    const cd = deriveAll(INITIAL_STATE);
    const cci = clusterBootstrapDiffCI(cd.aVals, cd.aCls, cd.bVals, cd.bCls, REPS, INITIAL_STATE.seed + 303, 0.95);
    return { gap: cd.aMean - cd.bMean, welchP: cd.welchP, ci: cci };
  }, []);

  const gap = d.aMean - d.bMean;
  const straddles = ci.diffLo <= 0 && ci.diffHi >= 0;
  const canonStraddles = canon.ci.diffLo <= 0 && canon.ci.diffHi >= 0;

  return (
    <ExploreModal
      open={open}
      onClose={onClose}
      onReset={() => dispatch({ type: 'RESET_ALL_DEFAULTS' })}
      dirty={dirty}
      title="§ 3 · Is the difference real?"
      explanation={
        <>
          <p>
            The stakeholder sees Summit at <strong>$12.60</strong> and Cedar at{' '}
            <strong>$7.60</strong> — a <strong>$5.00</strong> gap — and wants to reorder. But this
            slice has only 237 and 522 clicks. The question is whether a gap that size is
            distinguishable from noise.
          </p>
          <p className="mt-2">
            <strong>Why the t-test (Welch) breaks here.</strong> A t-test assumes each group&rsquo;s
            average is roughly normally distributed. That holds for tidy bell-curved data — but this
            revenue is <strong>79% exact zeros with a handful of huge conversions</strong> (skew ≈
            5). The mean is dragged around by a few whales, its standard error is understated, and
            the t-test happily returns <span className="font-mono">p = 0.033</span> —
            &ldquo;significant.&rdquo; It only looks decisive because its assumptions are violated.
          </p>
          <p className="mt-2">
            <strong>Why Mann–Whitney is preferred.</strong> Mann–Whitney doesn&rsquo;t average
            anything — it <strong>ranks</strong> all the clicks and asks how often one partner
            out-earns the other. No bell curve assumed, so heavy skew and whales don&rsquo;t fool
            it. Here it returns <span className="font-mono">p = 0.61</span>: once you stop letting a
            few big conversions dominate, the two partners are nearly indistinguishable. Same data,
            honest test, opposite conclusion.
          </p>
          <p className="mt-2">
            The <strong>cluster bootstrap</strong> confirms it while also fixing the shared-visit
            problem: resample whole visits thousands of times and watch where the $5 difference
            lands. <strong>If its interval contains zero, the gap is a coin-flip.</strong> Try to
            make it clear zero — you&rsquo;ll need a real effect (raise Δ) or far more data.
          </p>
        </>
      }
      delta={
        <div className="space-y-2 font-mono text-[11px]">
          <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Canonical → your variation
          </div>
          <Row label="Observed gap" was={`$${canon.gap.toFixed(2)}`} now={`$${gap.toFixed(2)}`} />
          <Row
            label="Welch p"
            was={canon.welchP.toFixed(3)}
            now={d.welchP.toFixed(3)}
            highlight={d.welchP < 0.05}
          />
          <Row
            label="Bootstrap CI"
            was={`[${canon.ci.diffLo.toFixed(1)}, ${canon.ci.diffHi.toFixed(1)}]`}
            now={`[${ci.diffLo.toFixed(1)}, ${ci.diffHi.toFixed(1)}]`}
          />
          <div className="flex items-center justify-between border-t border-slate-200 pt-1.5">
            <span className="text-slate-500">Verdict</span>
            <span className={`font-bold ${straddles ? 'text-rose-600' : 'text-emerald-600'}`}>
              {straddles ? 'coin-flip' : 'real difference'}
            </span>
          </div>
          {straddles !== canonStraddles && (
            <p className="rounded bg-amber-50 p-1.5 font-sans text-[10px] text-amber-800">
              Your change flipped the verdict.
            </p>
          )}
        </div>
      }
    >
      <Section3Significance
        variant="explore"
        state={state}
        dispatch={dispatch}
        aValues={d.aVals}
        aClusters={d.aCls}
        bValues={d.bVals}
        bClusters={d.bCls}
        isDefault={false}
        bootstrapCI={ci}
        bootstrapRunning={false}
        bootstrapStale={false}
        onRunBootstrap={() => {}}
      />
    </ExploreModal>
  );
}

function Row({ label, was, now, highlight }: { label: string; was: string; now: string; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-slate-500">{label}</span>
      <span className="flex items-center gap-1.5">
        <span className="text-slate-400">{was}</span>
        <span className="text-slate-300">→</span>
        <span className={`font-bold ${highlight ? 'text-amber-600' : 'text-slate-800'}`}>{now}</span>
      </span>
    </div>
  );
}
