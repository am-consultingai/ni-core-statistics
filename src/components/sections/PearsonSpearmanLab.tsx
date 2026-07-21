import { useState, useMemo } from 'react';
import { pearson, spearman } from '../../kernel/correlation';
import { createRng } from '../../kernel/rng';

/**
 * A self-contained lab for Pearson vs Spearman. Generates a clean scatter (so the knobs
 * actually bite — real data has the shape it has) and shows both coefficients live.
 *
 *   scatter   — loosen the cloud; Pearson and Spearman fall together (they agree on clean,
 *               linear data)
 *   outlier   — drag one point off-trend; Pearson lurches, Spearman barely moves
 *   curvature — bend the relationship monotonically; Spearman stays high (still perfectly
 *               ordered), Pearson collapses (it only measures straight lines)
 */
export default function PearsonSpearmanLab() {
  const [scatter, setScatter] = useState(0.35);
  const [outlier, setOutlier] = useState(0);
  const [curvature, setCurvature] = useState(0);

  const pts = useMemo(() => {
    const rng = createRng(7);
    const N = 40;
    const out: Array<[number, number]> = [];
    for (let i = 0; i < N; i++) {
      const x = -2 + (4 * i) / (N - 1) + (rng.next() - 0.5) * 0.15;
      // monotonic base, bent by curvature (order-preserving → Spearman ~unchanged)
      const mono = Math.sign(x) * Math.pow(Math.abs(x), 1 + curvature * 2.5);
      const norm = mono / Math.pow(2, curvature * 2.5); // keep range ~[-2,2]
      const y = norm + (rng.next() - 0.5) * 2 * scatter;
      out.push([x, y]);
    }
    // one high-leverage outlier far off the trend — this is what wrecks Pearson
    if (outlier > 0) out.push([5, -5 * outlier]);
    return out;
  }, [scatter, outlier, curvature]);

  const rP = useMemo(() => pearson(pts.map((p) => p[0]), pts.map((p) => p[1])), [pts]);
  const rS = useMemo(() => spearman(pts.map((p) => p[0]), pts.map((p) => p[1])), [pts]);

  // Fixed display range so the main cloud stays centred; the outlier is clamped to the edge.
  const RANGE = 3.3;
  const map = (v: number) => 8 + ((Math.max(-RANGE, Math.min(RANGE, v)) + RANGE) / (2 * RANGE)) * 84;

  // which measure is the trustworthy one at these settings?
  const gap = Math.abs(rP - rS);
  const verdict =
    outlier > 0.3 && gap > 0.12
      ? { who: 'Spearman', why: 'one outlier is dragging Pearson around; the rank measure ignores it.' }
      : curvature > 0.35 && rS - rP > 0.12
        ? { who: 'Spearman', why: 'the relationship is monotonic but curved — Pearson only sees the straight-line part.' }
        : { who: 'either', why: 'the data is clean and roughly linear, so the two measures agree.' };

  const Knob = ({
    label,
    value,
    set,
    min,
    max,
    hint,
  }: {
    label: string;
    value: number;
    set: (v: number) => void;
    min: number;
    max: number;
    hint: string;
  }) => (
    <div>
      <div className="flex justify-between font-medium text-slate-700">
        <span>{label}</span>
        <span className="font-mono text-blue-600">{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step="0.01"
        value={value}
        onChange={(e) => set(parseFloat(e.target.value))}
        className="mt-1 w-full accent-blue-600"
      />
      <p className="mt-0.5 text-[10px] leading-snug text-slate-400">{hint}</p>
    </div>
  );

  return (
    <div className="rounded-lg border border-slate-300 bg-white p-3">
      <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
        <span className="font-sans text-xs font-bold uppercase tracking-wider text-slate-700">
          Pearson vs Spearman — where each breaks
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* scatter + coefficients */}
        <div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-44 w-full rounded border border-slate-200 bg-slate-50">
            {pts.map((p, i) => {
              const isOut = outlier > 0 && i === pts.length - 1;
              return (
                <circle
                  key={i}
                  cx={map(p[0])}
                  cy={100 - map(p[1])}
                  r={isOut ? 2.6 : 1.6}
                  fill={isOut ? '#dc2626' : '#1d4ed8'}
                  opacity={isOut ? 0.9 : 0.5}
                />
              );
            })}
          </svg>
          <div className="mt-2 grid grid-cols-2 gap-2 text-center">
            <div className="rounded border border-blue-200 bg-blue-50 p-1.5">
              <span className="block font-sans text-[9px] font-bold uppercase text-blue-700">
                Pearson (linear)
              </span>
              <span className="font-mono text-lg font-extrabold text-blue-800">{rP.toFixed(2)}</span>
            </div>
            <div className="rounded border border-emerald-200 bg-emerald-50 p-1.5">
              <span className="block font-sans text-[9px] font-bold uppercase text-emerald-700">
                Spearman (rank)
              </span>
              <span className="font-mono text-lg font-extrabold text-emerald-800">
                {rS.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* knobs + verdict + when-to-use */}
        <div className="space-y-3 text-xs">
          <Knob label="Scatter" value={scatter} set={setScatter} min={0} max={1.2} hint="Loosen the cloud — both measures fall together." />
          <Knob label="Outlier" value={outlier} set={setOutlier} min={0} max={1} hint="Drag one point off-trend — watch only Pearson lurch." />
          <Knob label="Curvature" value={curvature} set={setCurvature} min={0} max={1} hint="Bend it monotonically — Spearman holds, Pearson drops." />

          <div className="rounded border border-slate-200 bg-slate-50 p-2 text-[11px] leading-snug text-slate-700">
            <strong>Use {verdict.who}</strong> here — {verdict.why}
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded border border-blue-100 bg-blue-50/50 p-2 text-[11px] leading-snug text-slate-700">
          <strong className="text-blue-800">Pearson</strong> — strength of a{' '}
          <strong>straight-line</strong> fit. It doesn&rsquo;t require normal data to compute, but a
          bell-shaped (normal) relationship <em>is</em> linear — so on normal data Pearson captures
          the dependence fully and its p-value is exact.{' '}
          <span className="text-slate-500">Breaks on curves, outliers, and heavy tails.</span>
        </div>
        <div className="rounded border border-emerald-100 bg-emerald-50/50 p-2 text-[11px] leading-snug text-slate-700">
          <strong className="text-emerald-800">Spearman</strong> — any monotonic or ordinal
          relationship. <span className="text-slate-500">Breaks on heavy ties; ignores magnitude.</span>
        </div>
      </div>
    </div>
  );
}
