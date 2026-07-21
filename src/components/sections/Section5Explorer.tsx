import { useReducer, useMemo } from 'react';
import { appReducer, INITIAL_STATE } from '../../state/store';
import { deriveAll } from '../../state/derive';
import { CANONICAL_PRIORS } from '../../kernel/bayes';
import { normalCdf } from '../../kernel/tests';
import ExploreModal from '../ExploreModal';
import Section5Bayes from './Section5Bayes';
import { DeltaRow, DeltaPanel } from './deltaHelpers';

export default function Section5Explorer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);
  const d = useMemo(() => deriveAll(state), [state]);
  const canon = useMemo(() => deriveAll(INITIAL_STATE), []);
  const dirty = JSON.stringify(state) !== JSON.stringify(INITIAL_STATE);

  const now = d.bayes.probABetter;
  const was = canon.bayes.probABetter;

  // Live intermediates for the four Bayes terms, so the derivation tracks the slider. These
  // reproduce bayesEvidence() exactly (verified): P(ahead) is a normal-CDF comparison of the
  // two beliefs; P(this month) is the product of two prior-predictive densities; the two
  // likelihoods are recovered from the theorem, since the composite hypothesis is hard head-on.
  const strength = state.prior.strength;
  const priorVarS = CANONICAL_PRIORS.a.se2 / Math.max(0.01, strength);
  const priorVarC = CANONICAL_PRIORS.b.se2 / Math.max(0.01, strength);
  const zPrior = (CANONICAL_PRIORS.a.mean - CANONICAL_PRIORS.b.mean) / Math.sqrt(priorVarS + priorVarC);
  const pH = normalCdf(zPrior);
  const dens = (x: number, m: number, v: number) =>
    Math.exp(-((x - m) * (x - m)) / (2 * v)) / Math.sqrt(2 * Math.PI * v);
  const densS = dens(d.aMean, CANONICAL_PRIORS.a.mean, priorVarS + d.aSe2);
  const densC = dens(d.bMean, CANONICAL_PRIORS.b.mean, priorVarC + d.bSe2);
  const pE = densS * densC;
  const pHgivenE = d.bayes.probABetter;
  const pEgivenH = (pHgivenE * pE) / Math.max(1e-12, pH);
  const f6 = (x: number) => x.toFixed(6);
  const f2 = (x: number) => x.toFixed(2);

  return (
    <ExploreModal
      open={open}
      onClose={onClose}
      onReset={() => dispatch({ type: 'RESET_ALL_DEFAULTS' })}
      dirty={dirty}
      title="§ 5 · Does the signal survive a prior?"
      explanation={
        <>
          <p>
            The thin Bing slice says Summit ($12.60) beats Cedar ($7.60). But each partner has a
            long history in this channel, and history says the opposite — Cedar usually earns more.
            <strong> Bayes' theorem combines the two</strong>, weighting each by how much we actually
            know: a noisy 237-click slice gets pulled hard toward its history, a settled one barely
            moves.
          </p>
          <p className="mt-2">
            Add or remove months of history. With enough history the thin slice loses almost all its
            weight and <strong>the ranking reverses</strong> — the apparent win was regression to the
            mean. Strip the history away and the raw slice speaks for itself again.
          </p>

          <div className="mt-3 rounded border border-slate-200 bg-white/60 p-3 text-[12px] leading-relaxed text-slate-600">
            <strong className="text-slate-800">How each number is computed</strong>
            <ul className="mt-1.5 list-disc space-y-1.5 pl-4">
              <li>
                <strong>Prior.</strong> Summit&rsquo;s Bing history <em>before</em> May —{' '}
                <span className="font-mono">n = 1,445</span> clicks averaging{' '}
                <span className="font-mono">$7.85</span>; Cedar&rsquo;s{' '}
                <span className="font-mono">n = 2,748</span> averaging{' '}
                <span className="font-mono">$10.79</span>. Each becomes a normal belief centred on
                that mean, whose variance is the squared standard error inflated by the design
                effect (deff ≈ 2.07 on these arms — clicks share visits).
              </li>
              <li>
                <strong>Likelihood.</strong> This May&rsquo;s slice: Summit{' '}
                <span className="font-mono">$12.60</span> (n = 237), Cedar{' '}
                <span className="font-mono">$7.60</span> (n = 522) — same variance treatment.
              </li>
              <li>
                <strong>Posterior mean</strong> = a precision-weighted average, each estimate
                weighted by <span className="font-mono">1 / variance</span>. Summit&rsquo;s thin
                slice carries only <span className="font-mono">~6%</span> of the weight, so{' '}
                <span className="font-mono">$12.60</span> collapses to{' '}
                <span className="font-mono">$8.14</span>; Cedar settles at{' '}
                <span className="font-mono">$9.98</span> — the crossover.
              </li>
              <li>
                <strong>P(Summit &gt; Cedar)</strong> compares the two posterior beliefs and asks how
                often a draw from Summit&rsquo;s exceeds one from Cedar&rsquo;s — here{' '}
                <span className="font-mono">3.6%</span>. The four-term Bayes table below the sliders
                shows the same result as prior × evidence ÷ total.
              </li>
            </ul>
            <p className="mt-2 text-[11px] text-slate-400">
              History length here is a teaching knob: it scales the prior&rsquo;s certainty. At the
              real 2-month window it reproduces the numbers above exactly.
            </p>
          </div>

          <div className="mt-3 rounded border border-slate-200 bg-white/60 p-3 text-[12px] leading-relaxed text-slate-600">
            <strong className="text-slate-800">
              Where the four probabilities in the table come from
            </strong>
            <span className="mt-0.5 block text-[11px] text-slate-400">
              Live at your current settings. H = &ldquo;Summit&rsquo;s true EPC is higher than
              Cedar&rsquo;s&rdquo;; the month E = the two observed slice means.
            </span>
            <ul className="mt-2 space-y-2 pl-0">
              <li>
                <span className="font-mono text-emerald-700">P(Summit ahead)</span> — compare the two
                prior beliefs directly:
                <div className="mt-0.5 overflow-x-auto font-mono text-[11px] text-slate-700">
                  Φ( ({f2(CANONICAL_PRIORS.a.mean)} − {f2(CANONICAL_PRIORS.b.mean)}) / √(
                  {f2(priorVarS)} + {f2(priorVarC)}) ) = Φ({zPrior.toFixed(2)}) ={' '}
                  <strong>{f6(pH)}</strong>
                </div>
              </li>
              <li>
                <span className="font-mono text-slate-600">P(this month)</span> — how expected the
                data was, as the product of each partner&rsquo;s prior-predictive density (prior
                spread + sampling spread):
                <div className="mt-0.5 overflow-x-auto font-mono text-[11px] text-slate-700">
                  density(Summit ${f2(d.aMean)}) × density(Cedar ${f2(d.bMean)}) = {f6(densS)} ×{' '}
                  {f6(densC)} = <strong>{f6(pE)}</strong>
                </div>
              </li>
              <li>
                <span className="font-mono text-amber-700">P(Summit ahead | this month)</span> — the
                same comparison as the first line, but using the <em>posteriors</em> instead of the
                priors: <strong className="font-mono">{(pHgivenE * 100).toFixed(1)}%</strong>. This
                is the answer.
              </li>
              <li>
                <span className="font-mono text-blue-700">P(this month | Summit ahead)</span> —
                recovered from Bayes&rsquo; theorem itself, because &ldquo;Summit ahead&rdquo; covers{' '}
                <em>every</em> way Summit could win, which is hard to integrate head-on:
                <div className="mt-0.5 overflow-x-auto font-mono text-[11px] text-slate-700">
                  P(ahead | month) · P(month) / P(ahead) = {f6(pHgivenE)} · {f6(pE)} / {f6(pH)} ={' '}
                  <strong>{f6(pEgivenH)}</strong>
                </div>
              </li>
            </ul>
          </div>
        </>
      }
      delta={
        <DeltaPanel>
          <DeltaRow label="P(Summit > Cedar)" was={`${(was * 100).toFixed(1)}%`} now={`${(now * 100).toFixed(1)}%`} />
          <DeltaRow label="Posterior Summit" was={`$${canon.bayes.a.post.mean.toFixed(2)}`} now={`$${d.bayes.a.post.mean.toFixed(2)}`} />
          <DeltaRow label="Posterior Cedar" was={`$${canon.bayes.b.post.mean.toFixed(2)}`} now={`$${d.bayes.b.post.mean.toFixed(2)}`} />
          <DeltaRow label="Ordering" was={canon.bayes.flipped ? 'reversed' : 'holds'} now={d.bayes.flipped ? 'reversed' : 'holds'} highlight={d.bayes.flipped} />
        </DeltaPanel>
      }
    >
      <Section5Bayes
        variant="explore"
        state={state}
        dispatch={dispatch}
        aMean={d.aMean}
        aSe2={d.aSe2}
        bMean={d.bMean}
        bSe2={d.bSe2}
        regimeBreak={d.regimeBreakActive}
        isDefault={false}
        bayes={d.bayes}
        evidence={d.evidence}
      />
    </ExploreModal>
  );
}
