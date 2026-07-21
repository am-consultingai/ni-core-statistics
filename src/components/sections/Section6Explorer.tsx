import { useReducer, useMemo } from 'react';
import { appReducer, INITIAL_STATE } from '../../state/store';
import { deriveAll } from '../../state/derive';
import ExploreModal from '../ExploreModal';
import Section6Trend from './Section6Trend';
import { DeltaRow, DeltaPanel } from './deltaHelpers';

export default function Section6Explorer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);
  const d = useMemo(() => deriveAll(state), [state]);
  const canon = useMemo(() => deriveAll(INITIAL_STATE).trendStats, []);
  const dirty = JSON.stringify(state) !== JSON.stringify(INITIAL_STATE);
  const t = d.trendStats;

  return (
    <ExploreModal
      open={open}
      onClose={onClose}
      onReset={() => dispatch({ type: 'RESET_ALL_DEFAULTS' })}
      dirty={dirty}
      title="§ 6 · Is the prior even valid?"
      explanation={
        <>
          <p>
            § 5 leaned on history to overturn the slice. But that only works if history is still
            representative. If performance <strong>shifted recently</strong> — a pricing change, a
            new competitor — the old average is a bad prior, and trusting it would mislead you.
          </p>
          <p className="mt-2">
            The latest day sits inside its normal seasonal band, and the regime-break test is quiet
            (z = −1.22), so the prior is safe. <strong>Inject a regime break</strong> and watch it
            fire — and note the warning cascade back to § 5: the moment history stops being
            representative, the Bayesian reversal can no longer be trusted.
          </p>
        </>
      }
      delta={
        <DeltaPanel>
          <DeltaRow label="Regime z" was={canon.regimeZ.toFixed(2)} now={t.regimeZ.toFixed(2)} highlight={Math.abs(t.regimeZ) > 2} />
          <DeltaRow label="Latest EPC" was={`$${canon.latest.toFixed(2)}`} now={`$${t.latest.toFixed(2)}`} />
          <DeltaRow label="Break?" was={canon.regimeBreak ? 'YES' : 'no'} now={t.regimeBreak ? 'YES' : 'no'} highlight={t.regimeBreak} />
          <DeltaRow label="Prior" was={canon.regimeBreak ? 'invalid' : 'safe'} now={d.regimeBreakActive ? 'invalid' : 'safe'} highlight={d.regimeBreakActive} />
        </DeltaPanel>
      }
    >
      <Section6Trend variant="explore" state={state} dispatch={dispatch} trendSeries={d.trendSeries} isDefault={false} />
    </ExploreModal>
  );
}
