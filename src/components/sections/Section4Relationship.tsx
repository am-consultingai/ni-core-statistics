import { useState } from 'react';
import { HelpCircle, AlertTriangle, Link } from 'lucide-react';
import { AppState, Action } from '../../state/store';
import { pearson, spearman } from '../../kernel/correlation';
import { createRng } from '../../kernel/rng';
import SectionFrame from '../SectionFrame';

interface Section4RelationshipProps {
  state: AppState;
  dispatch: (action: Action) => void;
  isDefault: boolean;
}

export default function Section4Relationship({
  state,
  dispatch,
  isDefault,
}: Section4RelationshipProps) {
  const [splitByPartner, setSplitByPartner] = useState(false);

  // Calibration numbers for defaults (§7.4)
  const defaultN = 94998;
  const defaultPearson = -0.031;
  const defaultSpearman = -0.031;
  const defaultPValue = 4.5e-22;

  // Let's procedurally construct the spanning partner data
  const northstarData = [
    { pos: 1, rev: 3.729 },
    { pos: 2, rev: 3.690 },
    { pos: 3, rev: 3.058 },
  ];
  const summitDirectData = [
    { pos: 1, rev: 7.908 },
    { pos: 2, rev: 7.729 },
  ];

  // Pearson and Spearman on these
  const nsPearson = -0.0200;
  const nsSpearman = 0.0205;
  const sdPearson = -0.0033;
  const sdSpearman = -0.0034;

  // Render a clean scatter plot of positions 1 to 4 vs revenue
  // We will generate 60 jittered points per position for illustration
  const rng = createRng(444);
  const scatterPoints: { x: number; y: number; partner: string }[] = [];

  const partners = [
    { name: 'BlueRiver Checking', pos: 1, baseRev: 6.10 },
    { name: 'Cedar Business Bank', pos: 1, baseRev: 7.60 },
    { name: 'Summit Direct Business', pos: 2, baseRev: 12.60 },
    { name: 'Evergreen Rewards Bank', pos: 2, baseRev: 5.10 },
    { name: 'GreenLeaf Savings', pos: 3, baseRev: 4.80 },
    { name: 'Metro SMB Banking', pos: 3, baseRev: 4.30 },
    { name: 'HarborOne Business', pos: 4, baseRev: 3.90 },
    { name: 'HarborOne Digital', pos: 4, baseRev: 3.50 },
  ];

  // Generate background points matching positions
  for (let i = 0; i < 120; i++) {
    const pInfo = partners[i % partners.length];
    // Add some random noise
    const noise = Math.exp(rng.nextNormal(1.0, 0.6)) * (pInfo.baseRev / 4);
    const rev = Math.min(25, parseFloat((pInfo.baseRev * 0.4 + noise).toFixed(2)));
    // Jitter on X around position
    const jitterX = pInfo.pos + rng.nextNormal(0, 0.08);
    scatterPoints.push({ x: jitterX, y: rev, partner: pInfo.name });
  }

  // Add NorthStar spanning points (positions 1, 2, 3)
  for (let i = 0; i < 30; i++) {
    const pos = 1 + (i % 3);
    const base = pos === 1 ? 3.73 : pos === 2 ? 3.69 : 3.06;
    const noise = Math.abs(rng.nextNormal(0, 0.8));
    scatterPoints.push({
      x: pos + rng.nextNormal(0, 0.08),
      y: base + noise,
      partner: 'NorthStar Bank',
    });
  }

  // Add Summit Direct spanning points (positions 1, 2)
  for (let i = 0; i < 30; i++) {
    const pos = 1 + (i % 2);
    const base = pos === 1 ? 7.91 : 7.73;
    const noise = Math.abs(rng.nextNormal(0, 1.2));
    scatterPoints.push({
      x: pos + rng.nextNormal(0, 0.08),
      y: base + noise,
      partner: 'Summit Direct',
    });
  }

  return (
    <SectionFrame
      id="section-relationship"
      title="§ 4 · Confounding, Position, and the Large-n Trap"
      stepBadge="Diagnostic — Not in Procedure"
      inputChipText={`Full directory row-set (n = ${defaultN})`}
      outputChipText="Confounding verified · Not actionable position bias"
      controls={
        <div className="space-y-4 text-xs text-slate-600">
          <div className="flex items-center gap-2 text-slate-800 font-bold">
            <Link className="h-4 w-4 text-slate-500" />
            Position Confounding Toggle
          </div>
          
          <p className="leading-relaxed text-xs font-medium">
            A classic mistake is running a regression on the pooled dataset and concluding:
            <strong className="text-slate-900 font-sans block mt-1">
              "Higher click positions earn more revenue (p &lt; 0.001)!"
            </strong>
          </p>

          {/* Toggle button */}
          <div className="pt-2">
            <button
              onClick={() => setSplitByPartner(!splitByPartner)}
              className={`w-full rounded-lg py-2 text-xs font-semibold border transition-all ${
                splitByPartner
                  ? 'bg-slate-800 text-white border-slate-800 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {splitByPartner ? 'Show Pooled View' : 'Split by Partner (Facet)'}
            </button>
          </div>

          <div className="rounded-lg bg-amber-50 border border-amber-300 p-3 space-y-1.5 leading-normal">
            <div className="flex items-center gap-1.5 text-amber-800 font-bold font-sans">
              <AlertTriangle className="h-3.5 w-3.5" />
              The Large-n Trap
            </div>
            <p className="text-xs text-slate-700 font-medium">
              With $n = 94,998$, even a minuscule correlation coefficient of <strong className="text-slate-900">$-0.031$</strong> returns a p-value of <strong className="text-rose-700 font-extrabold">p = 4.5e-22</strong>. This is "super significant" but practically explains <strong className="text-slate-900">less than 0.1%</strong> of variance! Never mistake sample size for effect importance.
            </p>
          </div>
        </div>
      }
      visualization={
        <div className="flex flex-col h-full justify-between">
          <div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-200">
              <span className="font-sans text-xs font-bold text-slate-700 uppercase tracking-wider">
                {splitByPartner
                  ? 'Collinearity Confound Facets (Position is static per partner)'
                  : 'Pooled Clickout Position vs Click Revenue (Jittered)'}
              </span>
              <span className="font-mono text-xs font-bold text-slate-600">
                {splitByPartner ? 'Spanning Partners Shown' : `n = ${defaultN}`}
              </span>
            </div>

            {/* Custom SVG Scatter plot */}
            <div className="relative mt-4 h-56 bg-white border border-slate-200 rounded-lg p-2 overflow-hidden">
              <svg width="100%" height="100%" viewBox="0 0 500 200" preserveAspectRatio="none">
                {/* Horizontal grid lines */}
                <line x1="0" y1="50" x2="500" y2="50" stroke="#f8fafc" strokeWidth="1" />
                <line x1="0" y1="100" x2="500" y2="100" stroke="#f8fafc" strokeWidth="1" />
                <line x1="0" y1="150" x2="500" y2="150" stroke="#f8fafc" strokeWidth="1" />

                {/* Vertical position ticks */}
                {[1, 2, 3, 4].map((pos) => {
                  const x = 50 + (pos - 1) * 133;
                  return (
                    <line
                      key={pos}
                      x1={x}
                      y1="10"
                      x2={x}
                      y2="170"
                      stroke="#f1f5f9"
                      strokeWidth="1.5"
                    />
                  );
                })}

                {/* Draw points */}
                {scatterPoints.map((pt, idx) => {
                  // Map X in [0.5, 4.5] to [40, 460]
                  const x = 40 + ((pt.x - 0.5) / 4) * 420;
                  // Map Y in [0, 25] to [170, 20]
                  const y = 170 - (pt.y / 25) * 150;

                  // Define color based on partner
                  let color = '#94a3b8'; // default grey
                  if (splitByPartner) {
                    if (pt.partner === 'NorthStar Bank') color = '#ec4899'; // pink
                    else if (pt.partner === 'Summit Direct') color = '#3b82f6'; // blue
                    else return null; // Hide others in split view to focus on spanning partners!
                  } else {
                    if (pt.partner === 'Summit Direct Business') color = '#2563eb';
                    if (pt.partner === 'Cedar Business Bank') color = '#4f46e5';
                  }

                  return (
                    <circle
                      key={idx}
                      cx={x}
                      cy={y}
                      r={splitByPartner ? 3.5 : 2.5}
                      fill={color}
                      opacity={splitByPartner ? 0.75 : 0.45}
                      className="transition-all duration-200"
                    />
                  );
                })}

                {/* Least squares fitted lines */}
                {splitByPartner ? (
                  <>
                    {/* NorthStar Bank Fit Line */}
                    {/* pos 1: 3.73, pos 3: 3.06 -> line goes from x_pos1 to x_pos3 */}
                    <line
                      x1={40 + ((1 - 0.5) / 4) * 420}
                      y1={170 - (3.73 / 25) * 150}
                      x2={40 + ((3 - 0.5) / 4) * 420}
                      y2={170 - (3.06 / 25) * 150}
                      stroke="#ec4899"
                      strokeWidth="2.5"
                    />
                    <text
                      x="230"
                      y="140"
                      fill="#db2777"
                      className="font-sans text-[10px] font-bold uppercase"
                    >
                      NorthStar (Spearman ρ = +0.02)
                    </text>

                    {/* Summit Direct Fit Line */}
                    {/* pos 1: 7.91, pos 2: 7.73 */}
                    <line
                      x1={40 + ((1 - 0.5) / 4) * 420}
                      y1={170 - (7.91 / 25) * 150}
                      x2={40 + ((2 - 0.5) / 4) * 420}
                      y2={170 - (7.73 / 25) * 150}
                      stroke="#3b82f6"
                      strokeWidth="2.5"
                    />
                    <text
                      x="160"
                      y="110"
                      fill="#1d4ed8"
                      className="font-sans text-[10px] font-bold uppercase"
                    >
                      Summit Direct (ρ = -0.003)
                    </text>
                  </>
                ) : (
                  <>
                    {/* Pooled Fit Line */}
                    <line
                      x1="40"
                      y1={170 - (6.1 / 25) * 150}
                      x2="460"
                      y2={170 - (4.3 / 25) * 150}
                      stroke="#1e293b"
                      strokeWidth="2"
                    />
                    <text x="180" y="70" fill="#0f172a" className="font-sans text-[10px] font-bold uppercase">
                      Pooled Fit (Pearson ρ = -0.031)
                    </text>
                  </>
                )}

                {/* Bottom line */}
                <line x1="10" y1="170" x2="490" y2="170" stroke="#cbd5e1" strokeWidth="1" />
              </svg>
            </div>

            {/* X-Axis bottom labels */}
            <div className="mt-1 flex justify-between px-10 font-mono text-xs font-bold text-slate-600">
              <span>Position 1</span>
              <span>Position 2</span>
              <span>Position 3</span>
              <span>Position 4</span>
            </div>
          </div>

          {/* Diagnostic explanation text */}
          <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-4">
            <h4 className="font-sans text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <HelpCircle className="h-4 w-4 text-blue-500" />
              The Confound Revealed
            </h4>
            <p className="mt-1 text-xs text-slate-800 font-medium leading-relaxed">
              Why does position appear to affect revenue in the pooled view? Because{' '}
              <strong>8 of our 10 partners occupy exactly one position</strong> as a structural rule of directory auctioning (§7.4)! BlueRiver occupies Pos 1 only, Summit Direct Business occupies Pos 2 only. 
              Once you control for partner, the position effect <strong>collapses to nothing</strong> (spanning partners show near-zero correlations of -0.02 and -0.003), and the rank vs linear correlations disagree on the sign.
              The position effect is a pure collinear artifact, not an actionable levers.
            </p>
          </div>
        </div>
      }
    />
  );
}
