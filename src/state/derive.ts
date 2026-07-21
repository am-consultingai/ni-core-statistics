/**
 * The whole analysis pipeline as ONE pure function of state.
 *
 * Params -> dataset -> shape/cluster -> arms -> tests/bayes/trend -> gate booleans.
 *
 * Extracted from App so it can run on *any* state, not just the page's canonical one. The
 * static main page calls it on INITIAL_STATE; each "look under the hood" modal calls it on its
 * own local state, so a learner can perturb one section in isolation and see the effect live.
 *
 * The bootstrap is the one thing NOT computed here — it is expensive and worker-backed on the
 * main page. Callers pass in a DiffCIResult (or null) and get the coin-flip gate derived from it.
 */

import { AppState } from './store';
import { isStateDefault } from './store';
import { getCanonicalDefaultData, generateDynamicData } from '../generate/dgp';
import { describeShape, ShapeStats } from '../kernel/shape';
import { designEffect, ClusterStats } from '../kernel/cluster';
import { welchT } from '../kernel/tests';
import { trendCheck, TrendResult } from '../kernel/trend';
import {
  bayesCompare,
  bayesEvidence,
  BayesComparison,
  BayesEvidence,
} from '../kernel/bayes';
import { DiffCIResult } from '../kernel/bootstrap';
import { pearson, spearman } from '../kernel/correlation';
import { createRng } from '../kernel/rng';

/** P(second click converts), split by whether the first click converted — the concrete form
 *  of correlation for zero-inflated data: does the first outcome predict the second? */
export interface ConditionalConv {
  ifConv: number; // P(second converts | first converted)
  ifZero: number; // P(second converts | first was $0)
  baseline: number; // P(second converts), unconditional
}

export interface VisitPairs {
  sameR: number; // PEARSON correlation of the same-visit pairs
  crossR: number; // Pearson of the cross-visit pairs (independence control)
  sameRho: number; // SPEARMAN (rank) correlation of the same-visit pairs
  crossRho: number; // Spearman of the cross-visit pairs
  multiVisits: number; // how many visits had 2+ clicks
  same: ConditionalConv; // conditional conversion within a visit
  cross: ConditionalConv; // conditional conversion across visits (should be flat)
}

export interface Derived {
  shapeStats: ShapeStats;
  clusterStats: ClusterStats;
  aVals: number[];
  aCls: string[];
  bVals: number[];
  bCls: string[];
  aMean: number;
  bMean: number;
  aSe2: number;
  bSe2: number;
  welchP: number;
  trendStats: TrendResult;
  regimeBreakActive: boolean;
  bayes: BayesComparison;
  evidence: BayesEvidence;
  trendSeries: { date: string; value: number; dow: number }[];
  visitPairs: VisitPairs;
}

/**
 * Extract click-out pairs for the § 2 correlation scatter.
 *   same  — one pair per multi-click visit (its first two clicks), the correlated case
 *   cross — the same clicks re-paired at random across visits, the independence control
 * Both are computed on the SAME multi-click population so the only difference is whether a
 * pair shares a visit. Capped and seeded so the scatter is deterministic and cheap.
 */
function extractVisitPairs(rev: number[], vis: string[], seed: number): VisitPairs {
  const byVisit = new Map<string, number[]>();
  for (let i = 0; i < rev.length; i++) {
    const g = byVisit.get(vis[i]);
    if (g) g.push(rev[i]);
    else byVisit.set(vis[i], [rev[i]]);
  }

  const same: Array<[number, number]> = [];
  const pool: number[] = [];
  let multiVisits = 0;
  for (const clicks of byVisit.values()) {
    if (clicks.length < 2) continue;
    multiVisits++;
    same.push([clicks[0], clicks[1]]);
    pool.push(clicks[0], clicks[1]);
  }

  const rng = createRng(seed + 77);
  // Cross-visit control: shuffle the same pool and re-pair, so the marginal distributions
  // match the same-visit pairs exactly — only the within-visit link is broken.
  const shuffled = pool.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const cross: Array<[number, number]> = [];
  for (let i = 0; i + 1 < shuffled.length; i += 2) cross.push([shuffled[i], shuffled[i + 1]]);

  const sameR = pearson(same.map((p) => p[0]), same.map((p) => p[1]));
  const crossR = pearson(cross.map((p) => p[0]), cross.map((p) => p[1]));
  const sameRho = spearman(same.map((p) => p[0]), same.map((p) => p[1]));
  const crossRho = spearman(cross.map((p) => p[0]), cross.map((p) => p[1]));

  // Conditional conversion: does the first click's outcome predict the second's?
  const cond = (pairs: Array<[number, number]>): ConditionalConv => {
    const convFirst = pairs.filter((p) => p[0] > 0);
    const zeroFirst = pairs.filter((p) => p[0] === 0);
    const rate = (sub: Array<[number, number]>) =>
      sub.length ? sub.filter((p) => p[1] > 0).length / sub.length : 0;
    return {
      ifConv: rate(convFirst),
      ifZero: rate(zeroFirst),
      baseline: pairs.length ? pairs.filter((p) => p[1] > 0).length / pairs.length : 0,
    };
  };

  return { sameR, crossR, sameRho, crossRho, multiVisits, same: cond(same), cross: cond(cross) };
}

const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / (x.length || 1);

export function deriveAll(state: AppState): Derived {
  const data = isStateDefault(state)
    ? getCanonicalDefaultData()
    : generateDynamicData(state.seed, {
        slice: state.slice,
        shape: state.shape,
        cluster: state.cluster,
        test: state.test,
        trend: state.trend,
        economics: state.economics,
      });

  const rev = data.allRows.map((r) => r.revenue);
  const vis = data.allRows.map((r) => r.visitId);
  const shapeStats = describeShape(rev);
  const clusterStats = designEffect(rev, vis);

  const a = data.allRows.filter((r) => r.partner === state.slice.partnerA);
  const b = data.allRows.filter((r) => r.partner === state.slice.partnerB);
  const aVals = a.map((r) => r.revenue);
  const aCls = a.map((r) => r.visitId);
  const bVals = b.map((r) => r.revenue);
  const bCls = b.map((r) => r.visitId);

  const aMean = mean(aVals);
  const bMean = mean(bVals);

  const varA = aVals.reduce((s, v) => s + (v - aMean) ** 2, 0) / Math.max(1, aVals.length - 1);
  const varB = bVals.reduce((s, v) => s + (v - bMean) ** 2, 0) / Math.max(1, bVals.length - 1);
  const aSe2 = (varA / (aVals.length || 1)) * designEffect(aVals, aCls).deff;
  const bSe2 = (varB / (bVals.length || 1)) * designEffect(bVals, bCls).deff;

  const welchP = welchT(aVals, bVals).pValue;

  const trendStats = trendCheck(data.trendSeries, { recentDays: state.trend.recentDays });
  const regimeBreakActive = state.trend.regimeBreak || trendStats.regimeBreak;

  const usePrior = state.prior.source !== 'none';
  const bayes = bayesCompare(aMean, aSe2, bMean, bSe2, state.prior.strength, usePrior);
  const evidence = bayesEvidence(aMean, aSe2, bMean, bSe2, state.prior.strength, usePrior);

  return {
    shapeStats,
    clusterStats,
    aVals,
    aCls,
    bVals,
    bCls,
    aMean,
    bMean,
    aSe2,
    bSe2,
    welchP,
    trendStats,
    regimeBreakActive,
    bayes,
    evidence,
    trendSeries: data.trendSeries,
    visitPairs: extractVisitPairs(rev, vis, state.seed),
  };
}

/** Coin-flip gate, derived from a bootstrap result the caller supplies. */
export function coinFlipFrom(ci: DiffCIResult | null): boolean | null {
  if (!ci) return null;
  return ci.diffLo <= 0 && ci.diffHi >= 0;
}
