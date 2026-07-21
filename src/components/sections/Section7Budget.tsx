import { ArrowUpDown, ShieldAlert, Coins } from 'lucide-react';
import { AppState, Action } from '../../state/store';
import { DEFAULT_BUDGET_TABLE, BudgetGroupResult } from '../../kernel/budget';
import SectionFrame from '../SectionFrame';

interface Section7BudgetProps {
  state: AppState;
  dispatch: (action: Action) => void;
  isDefault: boolean;
}

export default function Section7Budget({
  state,
  dispatch,
  isDefault,
}: Section7BudgetProps) {
  const cpcMult = state.economics.cpc;

  // Compute budget table dynamically by adjusting baseline CPVs
  const adjustedRows: BudgetGroupResult[] = DEFAULT_BUDGET_TABLE.map((row) => {
    // If we're not default, we can adjust. In default, we scale CPV by state.economics.cpc
    const cpv = row.cpv * cpcMult;
    const profit = row.epv - cpv;
    return {
      ...row,
      cpv,
      profit,
    };
  }).sort((a, b) => b.profit - a.profit);

  // Check if any paid channel has negative profit
  const hasMoneyLeak = adjustedRows.some((r) => r.profit < 0);
  const leakingRows = adjustedRows.filter((r) => r.profit < 0);

  const gateResult = {
    status: (hasMoneyLeak ? 'fail' : 'pass') as 'fail' | 'pass',
    title: hasMoneyLeak ? 'BUDGET LEAK IDENTIFIED' : 'PORTFOLIO PROFITABLE',
    description: hasMoneyLeak
      ? `Severe money leakage detected on paid campaigns: ${leakingRows
          .map((r) => `${r.channel} ${r.platform} ($${r.profit.toFixed(3)}/visit)`)
          .join(', ')}. A high conversion rate is misleading. You must adjust bids or halt campaigns immediately.`
      : 'All channel-platform combinations are returning a positive profit margin per visit.',
  };

  return (
    <SectionFrame
      id="section-budget"
      title="§ 7 · Budget & Economics — The Real Decision Metric"
      stepBadge="Procedure Step 5"
      inputChipText="Direct volume search and paid campaign records"
      outputChipText={`Economics evaluated (moneyLeaks = ${hasMoneyLeak ? 'TRUE' : 'FALSE'})`}
      gateResult={gateResult}
      controls={
        <div className="space-y-4 text-xs">
          {/* required bridge warning */}
          <div className="rounded-lg bg-indigo-50 border border-indigo-300 p-3.5 space-y-2 text-indigo-950">
            <span className="font-bold text-xs block text-indigo-900 uppercase tracking-wide">
              Pedagogical Bridge
            </span>
            <p className="text-xs font-semibold leading-relaxed">
              We now exit partner-level comparisons. The partner difference is a statistical coin-flip. 
              The <strong>real money leak</strong> lies here, in the macro search campaign metrics. 
            </p>
            <p className="text-[11px] font-bold text-indigo-800 italic">
              * Note: Partner-level assumptions are locked because we have moved to channel-grain economics.
            </p>
          </div>

          {/* Slider: CPC / Cost Multiplier */}
          <div>
            <div className="flex justify-between font-medium">
              <span className="text-slate-700">Cost/CPC Multiplier</span>
              <span className="font-mono font-bold text-blue-600">{cpcMult.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.2"
              max="2.5"
              step="0.05"
              value={cpcMult}
              onChange={(e) =>
                dispatch({ type: 'SET_ECONOMICS', payload: { cpc: parseFloat(e.target.value) } })
              }
              className="mt-1 w-full accent-blue-600"
            />
          </div>

          {/* Table Explanation box */}
          <div className="rounded-lg bg-amber-50 border border-amber-300 p-3 space-y-1.5 leading-normal text-slate-700">
            <div className="flex items-center gap-1 text-amber-800 font-extrabold font-sans">
              <ShieldAlert className="h-3.5 w-3.5" />
              Conversion is a Trap
            </div>
            <p className="text-xs font-medium text-slate-800">
              Stakeholders often prioritize campaigns based on <strong>Conversion Rate</strong>. 
              But as CPCs (CPV) inflate, high-converting platforms like <strong className="text-slate-950">Google Mobile (9.90% conversion)</strong> become severely unprofitable due to expensive search bids!
            </p>
          </div>
        </div>
      }
      visualization={
        <div className="flex flex-col h-full justify-between">
          <div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-200">
              <span className="font-sans text-xs font-bold text-slate-700 uppercase tracking-wider">
                Economics Ranking Table (By Profit per Visit)
              </span>
              <span className="font-mono text-xs font-bold text-slate-500">
                Sorted descending by profit margin
              </span>
            </div>

            {/* Ranked Table */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-xs text-left font-sans border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider">
                    <th className="py-2">Rank & Group</th>
                    <th className="py-2 text-right">Visits</th>
                    <th className="py-2 text-right">Conv%</th>
                    <th className="py-2 text-right">EPV ($)</th>
                    <th className="py-2 text-right">CPV ($)</th>
                    <th className="py-2 text-right">Profit / Visit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adjustedRows.map((row, idx) => {
                    const isLeaking = row.profit < 0;
                    return (
                      <tr
                        key={idx}
                        className={`transition-colors hover:bg-slate-50/80 ${
                          isLeaking ? 'bg-rose-50/50' : ''
                        }`}
                      >
                        {/* Name and Rank */}
                        <td className="py-2.5 font-semibold text-slate-800">
                          <span className="inline-block w-4 text-slate-500 font-mono">
                            {idx + 1}
                          </span>
                          <span className="rounded bg-slate-200 text-slate-800 px-1.5 py-0.5 text-[10px] font-bold mr-1 uppercase">
                            {row.channel}
                          </span>
                          <span className="text-slate-700 font-normal">{row.platform}</span>
                        </td>

                        {/* Volumes */}
                        <td className="py-2.5 text-right font-mono text-slate-500">
                          {row.visits.toLocaleString()}
                        </td>

                        {/* Conv */}
                        <td className="py-2.5 text-right font-mono text-slate-600">
                          {row.convPct.toFixed(2)}%
                        </td>

                        {/* EPV */}
                        <td className="py-2.5 text-right font-mono text-slate-500">
                          ${row.epv.toFixed(3)}
                        </td>

                        {/* CPV */}
                        <td className="py-2.5 text-right font-mono text-slate-500">
                          ${row.cpv.toFixed(3)}
                        </td>

                        {/* Profit margin */}
                        <td
                          className={`py-2.5 text-right font-mono font-bold ${
                            isLeaking ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          {isLeaking ? '-' : '+'}
                          ${Math.abs(row.profit).toFixed(3)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Google Mobile contrast callout */}
          <div className="mt-4 rounded-xl border border-rose-300 bg-rose-50 p-3 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="font-sans text-xs font-bold text-rose-900 uppercase tracking-wider block">
                🚨 The Profit Disconnect Spotlight
              </span>
              <p className="text-rose-950 text-xs font-medium leading-relaxed">
                Compare <strong>Google Mobile</strong> vs <strong>Bing Mobile</strong>. Google converts better (9.90% vs 8.97%), but because its search traffic CPC cost multiplier is inflated, <strong>Google Mobile leaks money (-${Math.abs(adjustedRows.find(r => r.channel === 'Google' && r.platform === 'mobile')?.profit || 0.293).toFixed(3)}/visit)</strong>, while Bing Mobile remains highly profitable (+${(adjustedRows.find(r => r.channel === 'Bing' && r.platform === 'mobile')?.profit || 0.609).toFixed(3)}/visit)!
              </p>
            </div>
          </div>
        </div>
      }
    />
  );
}
