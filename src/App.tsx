/**
 * Deterministic Analysis Workshop - Interactive Companion
 * Main App Container wiring state reducer, DGP, statistical calculations,
 * and vertical pipeline sections.
 */

import { useReducer, useMemo, useState } from 'react';
import { appReducer, INITIAL_STATE, isStateDefault } from './state/store';
import { getCanonicalDefaultData, generateDynamicData } from './generate/dgp';
import { describeShape } from './kernel/shape';
import { designEffect } from './kernel/cluster';
import { trendCheck } from './kernel/trend';
import { welchT } from './kernel/tests';
import { clusterBootstrapDiffCI } from './kernel/bootstrap';
import { coinFlipFrom, deriveAll } from './state/derive';
import { bayesCompare, bayesEvidence } from './kernel/bayes';

// Component imports
import Section0Question from './components/sections/Section0Question';
import Section1Shape from './components/sections/Section1Shape';
import Section2EffectiveN from './components/sections/Section2EffectiveN';
import Section3Significance from './components/sections/Section3Significance';
import Section3Explorer from './components/sections/Section3Explorer';
import Section1Explorer from './components/sections/Section1Explorer';
import Section2Explorer from './components/sections/Section2Explorer';
import Section5Explorer from './components/sections/Section5Explorer';
import Section6Explorer from './components/sections/Section6Explorer';
import Section5Bayes from './components/sections/Section5Bayes';
import Section6Trend from './components/sections/Section6Trend';
import Section8Synthesis from './components/sections/Section8Synthesis';
import WelcomeModal from './components/WelcomeModal';
import amLogo from './assets/am-logo.png';

// Icons
import { Info } from 'lucide-react';

const NAV: Array<[string, string]> = [
  ['Question', 'section-question'],
  ['Shape', 'section-shape'],
  ['Clustering', 'section-cluster'],
  ['Significance', 'section-significance'],
  ['Bayes', 'section-bayes'],
  ['Trend', 'section-trend'],
  ['Verdict', 'section-synthesis'],
];

// Scroll a section into view, clearing the sticky cockpit at the top.
function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const y = el.getBoundingClientRect().top + window.scrollY - 150;
  window.scrollTo({ top: y, behavior: 'smooth' });
}

export default function App() {
  const [state, dispatch] = useReducer(appReducer, INITIAL_STATE);

  const isDefault = useMemo(() => isStateDefault(state), [state]);

  // Which section's "under the hood" frame is open (null = none).
  const [openExplorer, setOpenExplorer] = useState<string | null>(null);

  // First-visit welcome, shown once per browser session.
  const [showWelcome, setShowWelcome] = useState(() => {
    try {
      return !sessionStorage.getItem('ni_welcomed');
    } catch {
      return true;
    }
  });
  const dismissWelcome = () => {
    try {
      sessionStorage.setItem('ni_welcomed', '1');
    } catch {
      /* private mode — just close */
    }
    setShowWelcome(false);
  };

  // The static page shows the canonical bootstrap result, computed once. The main page no
  // longer runs the bootstrap interactively — that lives inside each section's frame.
  const pageCI = useMemo(
    () => clusterBootstrapDiffCI(
      getCanonicalDefaultData().aRows.map((r) => r.revenue),
      getCanonicalDefaultData().aRows.map((r) => r.visitId),
      getCanonicalDefaultData().bRows.map((r) => r.revenue),
      getCanonicalDefaultData().bRows.map((r) => r.visitId),
      500, INITIAL_STATE.seed + 303, 0.95,
    ),
    [],
  );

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
    // Depend only on what the generator actually reads. It uses test.trueEffect and nothing
    // else from `test`, and ignores `economics` entirely — so depending on those objects
    // regenerated the whole dataset (and every array derived from it) whenever an unrelated
    // control moved, e.g. the confidence-level or bootstrap-replicates slider.
  }, [
    isDefault,
    state.seed,
    state.slice,
    state.shape,
    state.cluster,
    state.test.trueEffect,
    state.trend,
  ]);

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

  // The page is static and always tells the canonical story, so the header and summary strip
  // read the canonical bootstrap (pageCI) directly. The interactive, worker-backed bootstrap
  // now lives inside § 3's "look under the hood" frame, not here.
  const bootstrapCI = pageCI;
  const isCoinFlip = useMemo(() => coinFlipFrom(pageCI), [pageCI]);
  const visitPairs = useMemo(() => deriveAll(state).visitPairs, [state]);

  // ---- Bayes: computed ONCE, here, and passed down -------------------------
  // Section 5 previously ran its own copy with different priors (8.0 / 10.5, var 0.1)
  // than this block, so the header verdict and the Bayes section disagreed:
  // P(A>B) = 0.0% in the header vs 3.6% in the section. One source of truth now.
  const bayes = useMemo(
    () =>
      bayesCompare(aMean, aSe2, bMean, bSe2, state.prior.strength, state.prior.source !== 'none'),
    [aMean, aSe2, bMean, bSe2, state.prior.strength, state.prior.source]
  );
  const evidence = useMemo(
    () =>
      bayesEvidence(aMean, aSe2, bMean, bSe2, state.prior.strength, state.prior.source !== 'none'),
    [aMean, aSe2, bMean, bSe2, state.prior.strength, state.prior.source]
  );
  const isFlipped = bayes.flipped;
  // Same threshold §8 uses, so the header and the synthesis cannot disagree.
  const isDecisive = bayes.decisive;
  const probABetter = bayes.probABetter;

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
    // Welch p is the trap — the most load-bearing number on the page. ~0.2 ms, no bootstrap
    // needed, so it is always live rather than gated behind the Run button.
    const welchP = welchT(aVals, bVals).pValue;
    const ciLo = bootstrapCI?.diffLo ?? NaN;
    const ciHi = bootstrapCI?.diffHi ?? NaN;

    // 4. Bayes Metrics
    const priorStr = state.prior.strength;
    const postProbA = probABetter * 100;

    // 5. Trend
    const isTrendStable = !isRegimeBreakActive;
    const regimeZ = trendStats.regimeZ;

    return {
      rowCount,
      skew,
      zeroSharePct,
      deff,
      icc,
      effectiveN,
      epvGap,
      welchP,
      ciLo,
      ciHi,
      priorStr,
      postProbA,
      isTrendStable,
      regimeZ,
    };
  }, [shapeStats, clusterStats, aMean, bMean, aVals, bVals, bootstrapCI, state.prior.strength, probABetter, isRegimeBreakActive, trendStats.regimeZ]);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased selection:bg-blue-100">
      <WelcomeModal open={showWelcome} onClose={dismissWelcome} onJump={scrollToSection} />
      {/* Sticky Top Cockpit Bar (Header, Quantitative Summary, & Live Monitors) */}
      <div className="sticky top-0 z-40 w-full bg-slate-900 shadow-md">
        {/* Top Header Bar */}
        <header className="w-full border-b border-slate-800 bg-slate-900 px-6 py-3 text-white">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 lg:flex-row lg:items-center">
            <div className="flex items-center gap-3">
              <a
                href="https://www.amconsultingai.com"
                target="_blank"
                rel="noreferrer"
                className="shrink-0 transition-opacity hover:opacity-90"
                aria-label="AM Consulting — amconsultingai.com"
              >
                <span className="inline-flex items-center rounded-lg bg-white px-3 py-2 shadow-sm">
                  <img
                    src={amLogo}
                    alt="AM Consulting"
                    className="h-9 w-auto object-contain md:h-11"
                  />
                </span>
              </a>
              <div>
                <h1 className="font-display text-md font-extrabold tracking-tight md:text-lg">
                  Deterministic Analysis Companion
                </h1>
                <p className="font-sans text-[10px] text-slate-300 font-semibold tracking-wide uppercase mt-0.5">
                  Interactive companion to the deterministic-analysis procedure
                </p>
              </div>
            </div>

            {/* Section navigation */}
            <nav className="hidden flex-wrap items-center justify-end gap-0.5 md:flex">
              {NAV.map(([label, id]) => (
                <button
                  key={id}
                  onClick={() => scrollToSection(id)}
                  className="rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-slate-300 transition-colors hover:bg-white/10 hover:text-cyan-300 cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </nav>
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
                  <div className="flex items-center gap-1">
                    <span>Welch p:</span>
                    <span className={`font-mono font-bold ${summaryMetrics.welchP < 0.05 ? 'text-amber-300' : 'text-slate-100'}`}>
                      {summaryMetrics.welchP < 0.0001
                        ? summaryMetrics.welchP.toExponential(1)
                        : summaryMetrics.welchP.toFixed(4)}
                    </span>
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
                  <span className="text-[10px] text-slate-400 font-medium font-sans">P(Summit &gt; Cedar)</span>
                </div>
                <div className="text-[11px] text-slate-300 font-medium space-y-0.5">
                  <div>Prior Weight: <span className="text-slate-100 font-bold">{summaryMetrics.priorStr.toFixed(1)}x</span></div>
                </div>
              </div>

              {/* Card 5: Trend */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1 shadow-sm col-span-2 md:col-span-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  §6 Trend
                </span>
                <div className="flex items-baseline gap-1">
                  <span className={`font-mono text-base font-black ${summaryMetrics.isTrendStable ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {summaryMetrics.isTrendStable ? 'STABLE' : 'BREAK!'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 font-medium space-y-0.5">
                  <div>Regime z: <span className="text-slate-100 font-bold">{summaryMetrics.regimeZ.toFixed(2)}</span></div>
                </div>
              </div>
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
          <Section1Shape variant="page" onExplore={() => setOpenExplorer('shape')} state={state} dispatch={dispatch} shapeStats={shapeStats} isDefault={isDefault} />
          <Section1Explorer open={openExplorer === 'shape'} onClose={() => setOpenExplorer(null)} />
          <Section2EffectiveN variant="page" onExplore={() => setOpenExplorer('effn')} state={state} dispatch={dispatch} clusterStats={clusterStats} shapeStats={shapeStats} visitPairs={visitPairs} isDefault={isDefault} />
          <Section2Explorer open={openExplorer === 'effn'} onClose={() => setOpenExplorer(null)} />
          <Section3Significance
            variant="page"
            onExplore={() => setOpenExplorer('sig')}
            state={state}
            dispatch={dispatch}
            aValues={aVals}
            aClusters={aCls}
            bValues={bVals}
            bClusters={bCls}
            isDefault={isDefault}
            bootstrapCI={pageCI}
            bootstrapRunning={false}
            bootstrapStale={false}
            onRunBootstrap={() => {}}
          />
          <Section3Explorer open={openExplorer === 'sig'} onClose={() => setOpenExplorer(null)} />
          <Section5Bayes
            variant="page"
            onExplore={() => setOpenExplorer('bayes')}
            state={state}
            dispatch={dispatch}
            aMean={aMean}
            aSe2={aSe2}
            bMean={bMean}
            bSe2={bSe2}
            regimeBreak={isRegimeBreakActive}
            isDefault={isDefault}
            bayes={bayes}
            evidence={evidence}
          />
          <Section5Explorer open={openExplorer === 'bayes'} onClose={() => setOpenExplorer(null)} />
          <Section6Trend variant="page" onExplore={() => setOpenExplorer('trend')} state={state} dispatch={dispatch} trendSeries={data.trendSeries} isDefault={isDefault} />
          <Section6Explorer open={openExplorer === 'trend'} onClose={() => setOpenExplorer(null)} />
          <Section8Synthesis
            state={state}
            shapeStats={shapeStats}
            clusterStats={clusterStats}
            isDefault={isDefault}
            isCoinFlip={isCoinFlip}
            regimeBreak={isRegimeBreakActive}
            isFlipped={isFlipped}
            probABetter={probABetter}
          />
        </div>
      </main>
    </div>
  );
}
