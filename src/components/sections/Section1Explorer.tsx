import { useReducer, useMemo } from 'react';
import { appReducer, INITIAL_STATE } from '../../state/store';
import { deriveAll } from '../../state/derive';
import ExploreModal from '../ExploreModal';
import Section1Shape from './Section1Shape';
import { DeltaRow, DeltaPanel } from './deltaHelpers';

export default function Section1Explorer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);
  const d = useMemo(() => deriveAll(state), [state]);
  const canon = useMemo(() => deriveAll(INITIAL_STATE).shapeStats, []);
  const dirty = JSON.stringify(state) !== JSON.stringify(INITIAL_STATE);
  const s = d.shapeStats;

  return (
    <ExploreModal
      open={open}
      onClose={onClose}
      onReset={() => dispatch({ type: 'RESET_ALL_DEFAULTS' })}
      dirty={dirty}
      title="§ 1 · Is the mean trustworthy?"
      explanation={
        <>
          <p>
            Revenue per click is <strong>79% zeros</strong> — most clicks earn nothing — and the
            few that convert are wildly skewed, with the top 1% of rows holding 22% of all revenue.
            When a distribution looks like that, <strong>the mean is not a typical value</strong>: a
            handful of whales can invent a difference between two partners that isn&rsquo;t there.
          </p>
          <p className="mt-2">
            Push the zero share and the tail heaviness around. Watch the mean and median pull apart,
            and use &ldquo;trim whales&rdquo; to see how much of the average rides on a few rows —
            the tell that a t-test will mislead you downstream.
          </p>
          <p className="mt-3 rounded border border-slate-200 bg-white/60 p-2.5 text-[12px] text-slate-600">
            <strong>Data source.</strong> At rest the page shows the real{' '}
            <span className="font-mono">Bing / May&nbsp;2026</span> click-out slice —{' '}
            <strong>5,517 rows in 4,214 visits</strong> — extracted from the workshop dataset{' '}
            <span className="font-mono">online_banking_visit_clickouts.csv</span>. Move any control
            and the page simulates from parameters calibrated to that slice.
          </p>
        </>
      }
      delta={
        <DeltaPanel>
          <DeltaRow label="Skew" was={canon.skew.toFixed(2)} now={s.skew.toFixed(2)} highlight={s.skew > 1} />
          <DeltaRow label="Mean" was={`$${canon.mean.toFixed(2)}`} now={`$${s.mean.toFixed(2)}`} />
          <DeltaRow label="Zeros" was={`${(canon.zeroShare * 100).toFixed(0)}%`} now={`${(s.zeroShare * 100).toFixed(0)}%`} />
          <DeltaRow label="Top-1% share" was={`${(canon.top1Share * 100).toFixed(0)}%`} now={`${(s.top1Share * 100).toFixed(0)}%`} />
        </DeltaPanel>
      }
    >
      <Section1Shape variant="explore" state={state} dispatch={dispatch} shapeStats={s} isDefault={false} />
    </ExploreModal>
  );
}
