import { useReducer, useMemo } from 'react';
import { appReducer, INITIAL_STATE } from '../../state/store';
import { deriveAll } from '../../state/derive';
import ExploreModal from '../ExploreModal';
import Section2EffectiveN from './Section2EffectiveN';
import PearsonSpearmanLab from './PearsonSpearmanLab';
import { DeltaRow, DeltaPanel } from './deltaHelpers';

export default function Section2Explorer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);
  const d = useMemo(() => deriveAll(state), [state]);
  const canon = useMemo(() => deriveAll(INITIAL_STATE).clusterStats, []);
  const dirty = JSON.stringify(state) !== JSON.stringify(INITIAL_STATE);
  const c = d.clusterStats;

  return (
    <ExploreModal
      open={open}
      onClose={onClose}
      onReset={() => dispatch({ type: 'RESET_ALL_DEFAULTS' })}
      dirty={dirty}
      title="§ 2 · Is every row independent?"
      explanation={
        <>
          <p>
            A t-test assumes every row is an independent observation. But click-outs share visits —
            one visitor produces several clicks that rise and fall together — so the{' '}
            <strong>5,517 rows carry less information than 5,517 independent draws would</strong>.
            The design effect measures the shortfall; the effective sample size is what&rsquo;s left.
          </p>
          <p className="mt-2">
            Raise the clicks-per-visit and the within-visit correlation, then{' '}
            <strong>run the A/A test</strong>: it splits data that has <em>no real difference</em>{' '}
            and counts how often each test wrongly cries &ldquo;significant&rdquo;. The naive
            row-level test over-fires; the cluster-aware one stays near 5%. That gap is why the
            distinction matters.
          </p>

          <p className="mt-3 text-[13px] font-semibold text-slate-700">
            Which correlation should you even use?
          </p>
          <p className="mt-1 text-[13px]">
            &ldquo;Correlation&rdquo; is not one number. <strong>Pearson</strong> measures a
            straight-line fit; <strong>Spearman</strong> correlates the <em>ranks</em>. They agree
            on clean data and diverge on messy data — exactly the kind we have. Try the three knobs:
          </p>

          <div className="mt-3">
            <PearsonSpearmanLab />
          </div>

          <p className="mt-3 rounded border border-amber-200 bg-amber-50 p-2.5 text-[12px] leading-relaxed text-slate-700">
            <strong className="text-amber-900">Back to our data.</strong> On the same-visit revenue
            pairs, Pearson says <span className="font-mono">{d.visitPairs.sameR.toFixed(2)}</span> but
            a single whale pair swings it; Spearman says{' '}
            <span className="font-mono">{d.visitPairs.sameRho.toFixed(2)}</span>. With 79% zeros
            (massive ties) and whales (heavy tails), <strong>neither raw coefficient is
            trustworthy</strong> — which is precisely why clustering is measured with the{' '}
            <strong>design-effect ICC (a variance decomposition), not a naive correlation</strong>,
            and why § 3 reaches for the cluster bootstrap rather than a t-test.
          </p>
        </>
      }
      delta={
        <DeltaPanel>
          <DeltaRow label="ICC" was={canon.icc.toFixed(3)} now={c.icc.toFixed(3)} />
          <DeltaRow label="Design effect" was={canon.deff.toFixed(3)} now={c.deff.toFixed(3)} highlight={c.deff > 1.05} />
          <DeltaRow label="Effective n" was={Math.round(canon.nEff).toLocaleString()} now={Math.round(c.nEff).toLocaleString()} />
        </DeltaPanel>
      }
    >
      <Section2EffectiveN
        variant="explore"
        state={state}
        dispatch={dispatch}
        clusterStats={c}
        shapeStats={d.shapeStats}
        visitPairs={d.visitPairs}
        isDefault={false}
      />
    </ExploreModal>
  );
}
