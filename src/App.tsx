/**
 * Deterministic Analysis Workshop - Interactive Companion
 * Main App Container wiring state reducer, DGP, statistical calculations,
 * and vertical pipeline sections.
 */

import { useReducer, useMemo } from 'react';
import { appReducer, INITIAL_STATE, isStateDefault } from './state/store';
import { getCanonicalDefaultData, generateDynamicData } from './generate/dgp';
import { describeShape } from './kernel/shape';
import { designEffect } from './kernel/cluster';
import { trendCheck } from './kernel/trend';
import { clusterBootstrapDiffCI, rowBootstrapDiffCI } from './kernel/bootstrap';
import { DEFAULT_BUDGET_TABLE } from './kernel/budget';

// Component imports
import Section0Question from './components/sections/Section0Question';
import Section1Shape from './components/sections/Section1Shape';
import Section2EffectiveN from './components/sections/Section2EffectiveN';
import Section3Significance from './components/sections/Section3Significance';
import Section4Relationship from './components/sections/Section4Relationship';
import Section5Bayes from './components/sections/Section5Bayes';
import Section6Trend from './components/sections/Section6Trend';
import Section7Budget from './components/sections/Section7Budget';
import Section8Synthesis from './components/sections/Section8Synthesis';

// Icons
import {
  ShieldCheck,
  ShieldAlert,
  XCircle,
  RotateCcw,
  BookOpen,
  Info,
  Layers,
  ArrowUpDown,
  ChevronRight
} from 'lucide-react';

export default function App() {
  const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);

  const isDefault = useMemo(() => isStateDefault(state), [state]);

  // Step 1: Resolve the dataset from DGP (Hybrid / Defaults vs Dynamic Simulation)
  const data = useMemo(() => {
    if (isDefault) {
      return getCanonicalDefaultData();
    } else {
      return generateDynamicData(state.seed, {
        slice: state.slice,
        shape: state.shape,
        cluster: state.cluster,
        test: state.test,
        trend: state.trend,
        economics: state.economics
      });
    }
  }, [isDefault, state.seed, state.slice, state.shape, state.cluster, state.test, state.trend, state.economics]);

  // Step 2: Run synchronous calculations on the dataset
  // Section 1 Shape stats
  const shapeStats = useMemo(() => {
    return describeShape(data.allRows.map((r) => r.revenue));
  }, [data.allRows]);

  // Section 2 Clustering design effect
  const clusterStats = useMemo(() => {
    return designEffect(
      data.allRows.map((r) => r.revenue),
      data.allRows.map((r) => r.visitId)
    );
  }, [data.allRows]);

  // Extract SDB / Cedar (Arm A / B) lists for significance and Bayes
  const { aVals, aCls, bVals, bCls } = useMemo(() => {
    const a = data.allRows.filter((r) => r.partner === state.slice.partnerA);
    const b = data.allRows.filter((r) => r.partner === state.slice.partnerB);
    return {
      aVals: a.map((r) => r.revenue),
      aCls: a.map((r) => r.visitId),
      bVals: b.map((r) => r.revenue),
      bCls: b.map((r) => r.visitId),
    };
  }, [data.allRows, state.slice.partnerA, state.slice.partnerB]);

  // Calculate slice-level means for Arm A and Arm B
  const aMean = useMemo(() => aVals.reduce((sum, v) => sum + v, 0) / (aVals.length || 1), [aVals]);
  const bMean = useMemo(() => bVals.reduce((sum, v) => sum + v, 0) / (bVals.length || 1), [bVals]);

  // Clustered standard error squares for Bayes input
  const { aSe2, bSe2 } = useMemo(() => {
    const varA = aVals.reduce((sum, v) => sum + Math.pow(v - aMean, 2), 0) / Math.max(1, aVals.length - 1);
    const varB = bVals.reduce((sum, v) => sum + Math.pow(v - bMean, 2), 0) / Math.max(1, bVals.length - 1);
    
    // Scale standard errors by the design effect
    const deffA = designEffect(aVals, aCls).deff;
    const deffB = designEffect(bVals, bCls).deff;

    return {
      aSe2: (varA / (aVals.length || 1)) * deffA,
      bSe2: (varB / (bVals.length || 1)) * deffB,
    };
  }, [aVals, aCls, bVals, bCls, aMean, bMean]);

  // Trend analysis statistics
  const trendStats = useMemo(() => {
    return trendCheck(data.trendSeries, { recentDays: state.trend.recentDays });
  }, [data.trendSeries, state.trend.recentDays]);

  // Backward cascade hook: regimeBreak invalidates Bayes priormonth
  const isRegimeBreakActive = state.trend.regimeBreak || trendStats.regimeBreak;

  // Dynamic bootstrap CI calculation
  const bootstrapCI = useMemo(() => {
    if (isDefault) {
      return { diff: 5.000, diffLo: -1.571, diffHi: 12.482 };
    }
    const seed = state.seed + 303;
    if (state.test.cluster) {
      return clusterBootstrapDiffCI(
        aVals,
        aCls,
        bVals,
        bCls,
        state.test.nBoot,
        seed,
        state.test.ciLevel
      );
    } else {
      return rowBootstrapDiffCI(
        aVals,
        bVals,
        state.test.nBoot,
        seed,
        state.test.ciLevel
      );
    }
  }, [isDefault, aVals, aCls, bVals, bCls, state.test.cluster, state.test.nBoot, state.test.ciLevel, state.seed]);

  // Determine coin-flip (for significance display)
  const isCoinFlip = useMemo(() => {
    return bootstrapCI.diffLo <= 0 && bootstrapCI.diffHi >= 0;
  }, [bootstrapCI]);

  // Bayesian posterior checks
  const { isFlipped, probABetter } = useMemo(() => {
    if (isDefault && state.prior.strength === 1.0) {
      return { isFlipped: true, probABetter: 0.04 };
    }
    // Dynamic normal-normal conjugate update
    const priorMeanA = 8.0;
    const priorMeanB = 10.5;
    const priorVarA = 0.1 / state.prior.strength;
    const priorVarB = 0.1 / state.prior.strength;

    const wPriA = 1 / priorVarA;
    const wDatA = 1 / aSe2;
    const postVarA = 1 / (wPriA + wDatA);
    const postMeanA = (priorMeanA * wPriA + aMean * wDatA) * postVarA;

    const wPriB = 1 / priorVarB;
    const wDatB = 1 / bSe2;
    const postVarB = 1 / (wPriB + wDatB);
    const postMeanB = (priorMeanB * wPriB + bMean * wDatB) * postVarB;

    const flipped = (aMean > bMean) !== (postMeanA > postMeanB);
    const prob = pBetter(postMeanA, postVarA, postMeanB, postVarB);

    function pBetter(meanX: number, varX: number, meanY: number, varY: number): number {
      const totVar = varX + varY;
      if (totVar <= 0) return meanX > meanY ? 1 : 0;
      const z = (meanX - meanY) / Math.sqrt(totVar);
      // Simple erf-based normal CDF
      const a1 = 0.254829592;
      const a2 = -0.284496736;
      const a3 = 1.421413741;
      const a4 = -1.453152027;
      const a5 = 1.061405429;
      const p = 0.3275911;
      const sign = z < 0 ? -1 : 1;
      const absX = Math.abs(z) / Math.sqrt(2.0);
      const t = 1.0 / (1.0 + p * absX);
      const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
      return 0.5 * (1.0 + sign * y);
    }

    return {
      isFlipped: flipped,
      probABetter: prob,
    };
  }, [isDefault, aMean, bMean, aSe2, bSe2, state.prior.strength]);

  // Step 3: Compute detailed summary metrics for the executive dashboard
  const summaryMetrics = useMemo(() => {
    // 1. Shape Metrics
    const rowCount = shapeStats.n;
    const skew = shapeStats.skew;
    const zeroSharePct = shapeStats.zeroShare * 100;

    // 2. Cluster Metrics
    const deff = clusterStats.deff;
    const icc = clusterStats.icc;
    const effectiveN = Math.round(rowCount / deff);

    // 3. Significance Metrics
    const epvGap = aMean - bMean; // Summit EPC - Cedar EPC
    const ciLo = bootstrapCI.diffLo;
    const ciHi = bootstrapCI.diffHi;

    // 4. Bayes Metrics
    const priorStr = state.prior.strength;
    const postProbA = probABetter * 100;

    // 5. Trend & Economics
    const isTrendStable = !isRegimeBreakActive;
    
    // Calculate total money leak
    const cpcMult = state.economics.cpc;
    const adjustedRows = DEFAULT_BUDGET_TABLE.map((row) => {
      const cpv = row.cpv * cpcMult;
      const profit = row.epv - cpv;
      return { ...row, cpv, profit };
    });
    const leakingCampaigns = adjustedRows.filter((r) => r.profit < 0);
    const hasLeak = leakingCampaigns.length > 0;

    return {
      rowCount,
      skew,
      zeroSharePct,
      deff,
      icc,
      effectiveN,
      epvGap,
      ciLo,
      ciHi,
      priorStr,
      postProbA,
      isTrendStable,
      hasLeak,
      leakingCount: leakingCampaigns.length,
    };
  }, [shapeStats, clusterStats, aMean, bMean, bootstrapCI, state.prior.strength, probABetter, isRegimeBreakActive, state.economics.cpc]);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased selection:bg-blue-100">
      {/* Sticky Top Cockpit Bar (Header, Quantitative Summary, & Live Monitors) */}
      <div className="sticky top-0 z-40 w-full bg-slate-900 shadow-md">
        {/* Top Header Bar */}
        <header className="w-full border-b border-slate-800 bg-slate-900 px-6 py-3 text-white">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-600 p-1.5 text-white">
                <BookOpen className="h-4.5 w-4.5" />
              </div>
              <div>
                <h1 className="font-display text-md font-extrabold tracking-tight md:text-lg">
                  Deterministic Analysis Companion
                </h1>
                <p className="font-sans text-[10px] text-slate-300 font-semibold tracking-wide uppercase mt-0.5">
                  Google AI Studio Workshop Simulator · Interactive Sandbox Mode
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Status Calibrated banner */}
              <span className="rounded bg-emerald-500/10 px-2.5 py-0.5 font-sans text-[10px] font-bold text-emerald-400 tracking-wide border border-emerald-500/20">
                ● Sandbox Mode Active
              </span>
              
              {/* Reset Defaults button */}
              <button
                onClick={() => dispatch({ type: 'RESET_ALL_DEFAULTS' })}
                className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1 font-sans text-[10px] font-bold text-white hover:bg-blue-700 transition-colors shadow-sm cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Controls
              </button>
            </div>
          </div>
        </header>

        {/* Real-Time Quantitative Summary Dashboard */}
        <div className="w-full bg-slate-900 border-b border-slate-800 px-6 py-3.5 text-white">
          <div className="mx-auto max-w-5xl">
            <div className="flex items-center gap-2 mb-2">
              <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
              <h2 className="font-display text-[10px] font-black tracking-widest text-slate-200 uppercase">
                REAL-TIME QUANTITATIVE SUMMARY
              </h2>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {/* Card 1: Shape & Volume */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1 shadow-sm">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  §1 Distribution Shape
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-mono text-base font-black text-white">
                    {summaryMetrics.rowCount.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">visits</span>
                </div>
                <div className="text-[11px] text-slate-300 font-medium space-y-0.5">
                  <div>Skewness: <span className={Math.abs(summaryMetrics.skew) > 1 ? 'text-amber-300 font-bold' : 'text-emerald-400'}>{summaryMetrics.skew.toFixed(2)}</span></div>
                  <div>Zero-Infl: <span className="text-slate-100 font-bold">{summaryMetrics.zeroSharePct.toFixed(1)}%</span></div>
                </div>
              </div>

              {/* Card 2: Clustering & ESS */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1 shadow-sm">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  §2 Clustering & ESS
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-mono text-base font-black text-amber-300">
                    {summaryMetrics.effectiveN.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">Eff. N</span>
                </div>
                <div className="text-[11px] text-slate-300 font-medium space-y-0.5">
                  <div>Design Effect: <span className="text-amber-300 font-bold">{summaryMetrics.deff.toFixed(2)}x</span></div>
                  <div>Intra-Cluster: <span className="text-slate-100 font-bold">{summaryMetrics.icc.toFixed(3)}</span></div>
                </div>
              </div>

              {/* Card 3: Difference & CI */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1 shadow-sm">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  §3 Significance Gap
                </span>
                <div className="flex items-baseline gap-1">
                  <span className={`font-mono text-base font-black ${summaryMetrics.epvGap >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                    ${summaryMetrics.epvGap >= 0 ? '+' : ''}{summaryMetrics.epvGap.toFixed(3)}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">EPC Diff</span>
                </div>
                <div className="text-[11px] text-slate-300 font-medium space-y-0.5">
                  <div>95% Bootstrap CI:</div>
                  <div className="font-mono text-slate-100 font-bold text-[10px]">
                    [{summaryMetrics.ciLo.toFixed(2)}, {summaryMetrics.ciHi.toFixed(2)}]
                  </div>
                </div>
              </div>

              {/* Card 4: Bayes & Belief */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1 shadow-sm">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  §5 Bayesian Update
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-mono text-base font-black text-indigo-400">
                    {summaryMetrics.postProbA.toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium font-sans">P(A &gt; B)</span>
                </div>
                <div className="text-[11px] text-slate-300 font-medium space-y-0.5">
                  <div>Prior Weight: <span className="text-slate-100 font-bold">{summaryMetrics.priorStr.toFixed(1)}x</span></div>
                  <div>Verdict: <span className={`font-bold ${summaryMetrics.postProbA > 50 ? 'text-emerald-300' : 'text-indigo-400'}`}>{summaryMetrics.postProbA > 50 ? 'Summit' : 'Cedar'}</span></div>
                </div>
              </div>

              {/* Card 5: Trend & Profit Leak */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1 shadow-sm col-span-2 md:col-span-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  §6 & §7 Economics
                </span>
                <div className="flex items-baseline gap-1">
                  <span className={`font-mono text-sm font-black ${summaryMetrics.hasLeak ? 'text-rose-300' : 'text-emerald-300'}`}>
                    {summaryMetrics.hasLeak ? 'LEAK ACTIVE' : 'PROFITABLE'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 font-medium space-y-0.5">
                  <div>Regime: <span className={summaryMetrics.isTrendStable ? 'text-emerald-400' : 'text-rose-300 font-bold'}>{summaryMetrics.isTrendStable ? 'Stable' : 'Break!'}</span></div>
                  <div>Leaks: <span className={summaryMetrics.hasLeak ? 'text-rose-300 font-bold' : 'text-slate-100'}>{summaryMetrics.leakingCount} rows</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Gate Monitors Strip */}
        <div className="w-full bg-slate-950 border-b border-slate-800 px-6 py-2.5 text-white">
          <div className="mx-auto max-w-5xl flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-2 shrink-0">
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-black text-slate-200 tracking-wider uppercase border border-slate-700">
                LIVE MONITORS
              </span>
              <div className="h-4 w-[1px] bg-slate-800 hidden md:block" />
            </div>

            {/* Horizontal Steps of Gates */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-mono grow justify-between md:justify-start">
              {/* Gate 1: Shape */}
              <div className="flex items-center gap-1.5">
                <span className="text-slate-300 font-bold">① Shape</span>
                <span className="flex items-center gap-1 text-amber-300 font-bold bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/40 text-[10px]">
                  <ShieldAlert className="h-3 w-3" /> WARN
                </span>
              </div>

              <ChevronRight className="h-3 w-3 text-slate-500 hidden sm:block" />

              {/* Gate 2: Cluster */}
              <div className="flex items-center gap-1.5">
                <span className="text-slate-300 font-bold">② Cluster</span>
                <span className="flex items-center gap-1 text-amber-300 font-bold bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/40 text-[10px]">
                  <ShieldAlert className="h-3 w-3" /> WARN
                </span>
              </div>

              <ChevronRight className="h-3 w-3 text-slate-500 hidden sm:block" />

              {/* Gate 3: Significance */}
              <div className="flex items-center gap-1.5">
                <span className="text-slate-300 font-bold">③ Signif</span>
                <span className={`flex items-center gap-1 font-bold px-1.5 py-0.5 rounded border text-[10px] ${
                  isCoinFlip 
                    ? 'text-rose-300 bg-rose-500/20 border-rose-500/40' 
                    : 'text-emerald-300 bg-emerald-500/20 border-emerald-500/40'
                }`}>
                  {isCoinFlip ? <XCircle className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
                  {isCoinFlip ? 'FLIP' : 'PASS'}
                </span>
              </div>

              <ChevronRight className="h-3 w-3 text-slate-500 hidden sm:block" />

              {/* Gate 4: Bayes */}
              <div className="flex items-center gap-1.5">
                <span className="text-slate-300 font-bold">④ Bayes</span>
                <span className={`flex items-center gap-1 font-bold px-1.5 py-0.5 rounded border text-[10px] ${
                  isFlipped 
                    ? 'text-rose-300 bg-rose-500/20 border-rose-500/40' 
                    : 'text-emerald-300 bg-emerald-500/20 border-emerald-500/40'
                }`}>
                  {isFlipped ? <XCircle className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
                  {isFlipped ? 'REVERSE' : 'PASS'}
                </span>
              </div>

              <ChevronRight className="h-3 w-3 text-slate-500 hidden sm:block" />

              {/* Gate 5: Seasonality */}
              <div className="flex items-center gap-1.5">
                <span className="text-slate-300 font-bold">⑤ Season</span>
                <span className={`flex items-center gap-1 font-bold px-1.5 py-0.5 rounded border text-[10px] ${
                  isRegimeBreakActive 
                    ? 'text-rose-300 bg-rose-500/20 border-rose-500/40' 
                    : 'text-emerald-300 bg-emerald-500/20 border-emerald-500/40'
                }`}>
                  {isRegimeBreakActive ? <XCircle className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
                  {isRegimeBreakActive ? 'BREAK' : 'VALID'}
                </span>
              </div>
            </div>

            {/* Assembled Decision */}
            <div className="flex items-center gap-2 border-t border-slate-800 pt-2 md:border-t-0 md:pt-0 shrink-0">
              <span className="text-xs text-slate-200 uppercase tracking-wider font-bold">Decision:</span>
              <span className="rounded bg-rose-500/20 border border-rose-500/40 px-3 py-1 font-sans text-xs font-black text-rose-300 tracking-wider uppercase">
                {isCoinFlip && isFlipped && !isRegimeBreakActive ? 'DO NOT REORDER' : isCoinFlip ? 'HOLD DATA' : 'ACT ON PORTFOLIO'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Body Layout */}
      <main className="mx-auto max-w-5xl px-4 py-8 md:px-6 lg:py-12">
        {/* Single column container */}
        <div className="space-y-10 w-full">
          {/* Introductory note */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
            <h3 className="font-display text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Info className="h-4.5 w-4.5 text-blue-500" />
              Learner Instructions
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Scroll through the five gated pipeline steps below. Observe how changing any control or assumption re-runs its section and cascades down the page. Notice how two completely defensible-looking statistical procedures (the Naive path and the Rigorous path) yield opposite business decisions on the identical dataset.
            </p>
          </div>

          <Section0Question state={state} dispatch={dispatch} />
          <Section1Shape state={state} dispatch={dispatch} shapeStats={shapeStats} isDefault={isDefault} />
          <Section2EffectiveN state={state} dispatch={dispatch} clusterStats={clusterStats} isDefault={isDefault} />
          <Section3Significance
            state={state}
            dispatch={dispatch}
            aValues={aVals}
            aClusters={aCls}
            bValues={bVals}
            bClusters={bCls}
            isDefault={isDefault}
          />
          <Section4Relationship state={state} dispatch={dispatch} isDefault={isDefault} />
          <Section5Bayes
            state={state}
            dispatch={dispatch}
            aMean={aMean}
            aSe2={aSe2}
            bMean={bMean}
            bSe2={bSe2}
            regimeBreak={isRegimeBreakActive}
            isDefault={isDefault}
          />
          <Section6Trend state={state} dispatch={dispatch} trendSeries={data.trendSeries} isDefault={isDefault} />
          <Section7Budget state={state} dispatch={dispatch} isDefault={isDefault} />
          <Section8Synthesis
            state={state}
            shapeStats={shapeStats}
            clusterStats={clusterStats}
            isDefault={isDefault}
            isCoinFlip={isCoinFlip}
            isFlipped={isFlipped}
            probABetter={probABetter}
          />
        </div>
      </main>
    </div>
  );
}
