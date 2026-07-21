import { ArrowUpDown, HelpCircle, AlertTriangle } from 'lucide-react';
import { AppState, Action } from '../../state/store';

interface Section0QuestionProps {
  state: AppState;
  dispatch: (action: Action) => void;
}

export default function Section0Question({ state, dispatch }: Section0QuestionProps) {
  const partnersData = [
    { name: 'Summit Direct Business', epc: 12.60, highlight: true },
    { name: 'Summit Direct', epc: 7.80, highlight: false },
    { name: 'Cedar Business Bank', epc: 7.60, highlight: true },
    { name: 'BlueRiver Checking', epc: 6.10, highlight: false },
    { name: 'NorthStar Bank', epc: 5.40, highlight: false },
    { name: 'Evergreen Rewards Bank', epc: 5.10, highlight: false },
    { name: 'GreenLeaf Savings', epc: 4.80, highlight: false },
    { name: 'Metro SMB Banking', epc: 4.30, highlight: false },
    { name: 'HarborOne Business', epc: 3.90, highlight: false },
    { name: 'HarborOne Digital', epc: 3.50, highlight: false },
  ];

  const maxEpc = 14.0;

  const handleAnswer = (val: 'reorder' | 'dont') => {
    dispatch({ type: 'SET_GUT_ANSWER', payload: val });
  };

  return (
    <section className="relative w-full border border-slate-200 bg-white p-6 shadow-sm rounded-xl md:p-8">
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-xl font-bold tracking-tight text-slate-800 md:text-2xl">
          § 0 · The Stakeholder's Claim
        </h2>
        <span className="self-start rounded bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-blue-600 uppercase sm:self-auto">
          Framing — Not a Gate
        </span>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Stakeholder Conflict Description */}
        <div className="space-y-6 lg:col-span-5 bg-slate-50/50 p-6 rounded-xl border border-slate-100">
          <div className="flex items-center gap-2 text-blue-600">
            <HelpCircle className="h-5 w-5" />
            <h3 className="font-sans text-xs font-bold uppercase tracking-widest text-blue-600">
              The Question the Procedure Answers
            </h3>
          </div>

          <blockquote className="border-l-4 border-blue-500 pl-4 italic text-slate-600 text-sm leading-relaxed">
            "Overall, our main directory chart ranks partners A &gt; B &gt; C. But looking specifically at <strong className="text-slate-800">Bing</strong>, Partner A (<strong className="text-slate-800">Summit Direct Business, $12.60 EPC</strong>) vastly outranks Partner B (<strong className="text-slate-800">Cedar Business Bank, $7.60 EPC</strong>). Let's reorder the chart to prioritize A on Bing."
          </blockquote>

          <p className="text-slate-500 text-xs leading-relaxed">
            Your job as the analyst is <strong>not</strong> to confirm the reordering. It is to decide whether the apparent difference is a real, actionable signal or an artifact of thin data, seasonality, or randomness.
          </p>

          {/* Gut check interactive choice */}
          <div className="pt-4 border-t border-slate-100">
            <h4 className="font-sans text-sm font-bold text-slate-700">What is your gut feeling?</h4>
            <p className="text-xs text-slate-500 mt-1">Based on the raw difference below, should we reorder the chart for Bing?</p>
            <div className="mt-3 flex gap-3">
              <button
                onClick={() => handleAnswer('reorder')}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold border transition-all ${
                  state.userGutAnswer === 'reorder'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Yes, reorder ($12.60 vs $7.60 is huge)
              </button>
              <button
                onClick={() => handleAnswer('dont')}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold border transition-all ${
                  state.userGutAnswer === 'dont'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                No, hold (thin slice, likely noise)
              </button>
            </div>
          </div>

          {/* Naive t-test box */}
          <div className="rounded-lg bg-amber-50/50 border border-amber-200 p-4">
            <div className="flex items-center gap-2 text-amber-700 font-sans text-xs font-bold uppercase tracking-wider">
              <AlertTriangle className="h-4 w-4" />
              Standard Row-Level Welch t-test
            </div>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              If we run a naive, standard two-sample t-test on the individual clicks in this slice:
            </p>
            <div className="mt-2 flex items-baseline gap-2 font-mono">
              <span className="text-sm font-bold text-amber-800">p = 0.033</span>
              <span className="text-[10px] text-amber-600 font-semibold uppercase bg-amber-100 px-1.5 py-0.5 rounded">
                "Significant" (&lt; 0.05)
              </span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500 leading-relaxed italic">
              This p-value is clean, publishable, and <strong className="text-red-500 not-italic uppercase font-semibold">completely wrong</strong>. Let's see why.
            </p>
          </div>
        </div>

        {/* Right Column: EPC Horizontal Bar Chart */}
        <div className="lg:col-span-7 flex flex-col justify-between">
          <div className="flex-1 rounded-xl bg-slate-900 p-6 text-white shadow-inner">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="font-sans text-xs font-semibold text-slate-400 uppercase tracking-wider">
                EPC by Partner · Slice: Channel = Bing, May 2026
              </div>
              <div className="flex items-center gap-1 font-mono text-[10px] text-slate-400">
                <ArrowUpDown className="h-3.5 w-3.5 text-blue-400" /> Sorted Descending
              </div>
            </div>

            {/* SVG horizontal bar chart */}
            <div className="mt-4 space-y-3">
              {partnersData.map((item, idx) => {
                const widthPct = (item.epc / maxEpc) * 100;
                return (
                  <div key={idx} className="group relative flex items-center justify-between">
                    {/* Name container */}
                    <div className="w-1/3 truncate pr-2 text-right">
                      <span
                        className={`font-sans text-xs transition-colors ${
                          item.highlight
                            ? 'font-bold text-white'
                            : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      >
                        {item.name}
                      </span>
                    </div>

                    {/* Bar container */}
                    <div className="flex-1 h-5 bg-slate-800 rounded-sm overflow-hidden flex items-center">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className={`h-full transition-all duration-300 rounded-r-sm flex items-center justify-end px-2 ${
                          item.highlight
                            ? item.name.includes('Summit')
                              ? 'bg-blue-500' // Summit
                              : 'bg-indigo-400' // Cedar
                            : 'bg-slate-600 group-hover:bg-slate-500'
                        }`}
                      >
                        <span className="font-mono text-[10px] font-bold text-white">
                          ${item.epc.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* X-axis legends */}
            <div className="mt-4 flex justify-between pl-[33.3%] font-mono text-[9px] text-slate-500 border-t border-slate-800/50 pt-2">
              <span>$0.00</span>
              <span>$3.50</span>
              <span>$7.00</span>
              <span>$10.50</span>
              <span>$14.00</span>
            </div>
          </div>
          <div className="mt-2 text-slate-400 text-[11px] text-right font-mono italic">
            * Summit Direct Business ($12.60) vs Cedar Business Bank ($7.60) is the query slice of interest.
          </div>
        </div>
      </div>
    </section>
  );
}
