/**
 * Data Generating Process (DGP) for the Deterministic Analysis workshop.
 * Combines high-fidelity parametric simulation with exact calibration defaults.
 */

import { createRng } from '../kernel/rng';
import DEFAULT_SLICE from './defaultSlice.json';
import CALIBRATION from './calibration.json';
import { probit, normalCdf } from '../kernel/tests';

export interface ClickRecord {
  id: string;
  partner: string;
  revenue: number;
  visitId: string;
  position: number;
}

export interface DayRecord {
  date: string;
  value: number;
  dow: number;
}

export interface RawVisitRecord {
  channel: string;
  platform: string;
  converted: boolean;
  revenue: number;
}

export interface GeneratedData {
  aRows: ClickRecord[];
  bRows: ClickRecord[];
  allRows: ClickRecord[];
  trendSeries: DayRecord[];
  budgetRecords: RawVisitRecord[];
  isDefault: boolean;
}

// Canonical default constants and datasets as specified in §3
export const CANONICAL_SHAPE_STATS = {
  n: 5517,
  mean: 5.093,
  median: 0.000,
  trimmedMean10: 1.063,
  skew: 5.2,
  zeroShare: 0.786,
  top1Share: 0.223,
  max: 221.0
};

export const CANONICAL_DEFF_STATS = {
  n: 5517,
  k: 4214,
  mbar: 1.31,
  icc: 0.215,
  deff: 1.067,
  nEff: 5173
};

/**
 * The canonical default dataset: the REAL Bing / May-2026 click-out slice, shipped as data.
 *
 * This used to be synthesised — lognormal draws rescaled to hit the target means. That got
 * the means right by construction but nothing else: skew came out 14.5 against 5.2, ICC
 * 0.347 against 0.215, Welch p 0.062 against 0.033 (so the trap never fired), and the trend
 * series was a hand-authored 31-day array that reported a regime break at rest.
 *
 * Shape, clustering and tail behaviour cannot be faked into agreement simultaneously, so the
 * default state now ships the 5,517 real rows (77 KB). Every §3.1 figure is then exact by
 * construction, and the generator is used only for perturbation once a control moves.
 */
export function getCanonicalDefaultData(): GeneratedData {
  const partners = DEFAULT_SLICE.partners as string[];
  const rev = DEFAULT_SLICE.rev as number[];
  const visit = DEFAULT_SLICE.visit as number[];
  const pIdx = DEFAULT_SLICE.partnerIdx as number[];
  const pos = DEFAULT_SLICE.position as number[];

  const allRows: ClickRecord[] = new Array(rev.length);
  for (let i = 0; i < rev.length; i++) {
    allRows[i] = {
      id: `d_${i}`,
      partner: partners[pIdx[i]],
      revenue: rev[i],
      visitId: `v_${visit[i]}`,
      position: pos[i],
    };
  }

  return {
    aRows: allRows.filter((r) => r.partner === 'Summit Direct Business'),
    bRows: allRows.filter((r) => r.partner === 'Cedar Business Bank'),
    allRows,
    trendSeries: DEFAULT_SLICE.trend as DayRecord[],
    // Section 7 reads the measured DEFAULT_BUDGET_TABLE directly; visit-grain rows are not
    // needed at defaults and would only duplicate it.
    budgetRecords: [],
    isDefault: true,
  };
}

/**
 * The data-generating process.
 *
 * Design rule: each control perturbs ONE property and leaves the rest of the world standing.
 * The previous version assigned partners with a 31% coin flip across all rows, so ANY
 * parameter change collapsed the Summit/Cedar arms from 237/522 to ~1655/3862 and their
 * means from $12.60/$7.60 to ~$5.00/$4.74. Nudging "day-of-week amplitude" destroyed the
 * page's premise. Composition is now allocated from calibrated shares instead.
 *
 * The mean-invariance trick: revenue is drawn only where the latent score clears the
 * zero-inflation threshold, so its expectation is conditional on that tail:
 *
 *   E[base * e^{sigma*z - sigma^2/2} * 1{z > t}] = base * Phi(sigma - t)
 *
 * Dividing each partner's base by Phi(sigma - t) therefore pins its mean to the calibrated
 * EPC *regardless of where the zero-inflation and tail sliders sit*. Moving zero-inflation
 * changes the share of zeros and nothing else.
 */
export function generateDynamicData(
  seed: number,
  params: {
    slice: { channel: string; month: string; partnerA: string; partnerB: string };
    shape: { n: number; zeroInflation: number; tailShape: number; trimWhales: boolean };
    cluster: { clicksPerVisit: number; icc: number };
    test: { trueEffect: number };
    trend: { regimeBreak: boolean; regimeMagnitude: number; dowAmplitude: number; recentDays: number };
    economics: { cpc: number };
  }
): GeneratedData {
  const rng = createRng(seed);
  const CAL = CALIBRATION;

  const n = Math.max(2, Math.round(params.shape.n));
  const zeroInflation = Math.min(0.995, Math.max(0, params.shape.zeroInflation));
  // Calibrated so the default tailShape (5.2) lands near the real slice's skew of 5.2.
  const sigma = 0.35 + (params.shape.tailShape / 10) * 1.25;
  const mbar = Math.max(1, params.cluster.clicksPerVisit);
  // Latent correlation attenuates through the threshold and the exponential; the exponent
  // was tuned by sweep so the realised ICC tracks the slider (0.215 -> 0.217).
  const rho = Math.max(0, Math.min(0.995, Math.pow(Math.max(0, params.cluster.icc), 0.7)));
  const t = probit(zeroInflation);
  const convFactor = Math.max(1e-6, normalCdf(sigma - t));
  const delta = params.test.trueEffect;

  // ---- allocate rows to partners by calibrated share (largest-remainder) ----
  const cals = CAL.partners as Array<{ name: string; share: number; epc: number }>;
  const counts = cals.map((p) => Math.floor(p.share * n));
  let remaining = n - counts.reduce((a, b) => a + b, 0);
  const order = cals
    .map((p, idx) => ({ idx, frac: p.share * n - Math.floor(p.share * n) }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; remaining > 0; k++, remaining--) counts[order[k % order.length].idx]++;

  const partnerOf: number[] = [];
  for (let pi = 0; pi < cals.length; pi++) {
    for (let c = 0; c < counts[pi]; c++) partnerOf.push(pi);
  }
  // Shuffle so visits mix partners, as they do in the real slice.
  for (let i = partnerOf.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [partnerOf[i], partnerOf[j]] = [partnerOf[j], partnerOf[i]];
  }

  // Delta is a shift on partner A's mean, applied to that partner only.
  const baseOf = cals.map((p) => {
    const epc = p.epc + (p.name === params.slice.partnerA ? delta : 0);
    return epc / convFactor;
  });

  const posMatrix = CAL.positionMatrix as Record<string, number[]>;
  const numVisits = Math.max(1, Math.ceil(n / mbar));
  const clusterShock = new Float64Array(numVisits);
  for (let v = 0; v < numVisits; v++) clusterShock[v] = rng.nextNormal(0, 1);

  const aRows: ClickRecord[] = [];
  const bRows: ClickRecord[] = [];
  let allRows: ClickRecord[] = [];

  for (let i = 0; i < n; i++) {
    const pi = partnerOf[i];
    const name = cals[pi].name;
    const visitIdx = Math.min(numVisits - 1, Math.floor(i / mbar));

    const indVal = rng.nextNormal(0, 1);
    const z = clusterShock[visitIdx] * Math.sqrt(rho) + indVal * Math.sqrt(1 - rho);
    const revenue = z > t ? Math.max(0, baseOf[pi] * Math.exp(z * sigma - (sigma * sigma) / 2)) : 0;

    const allowed = posMatrix[name] ?? [1];
    const row: ClickRecord = {
      id: `c_${i}`,
      partner: name,
      revenue: parseFloat(revenue.toFixed(4)),
      visitId: `v_${visitIdx}`,
      position: allowed[Math.floor(rng.next() * allowed.length)],
    };
    allRows.push(row);
    if (name === params.slice.partnerA) aRows.push(row);
    else if (name === params.slice.partnerB) bRows.push(row);
  }

  // Whale trim is a filter on THIS sample, not a different world.
  if (params.shape.trimWhales) {
    const sorted = allRows.map((r) => r.revenue).sort((x, y) => x - y);
    const cut = sorted[Math.floor(0.99 * (sorted.length - 1))];
    allRows = allRows.filter((r) => r.revenue <= cut);
  }

  // ---- daily EPC series: level + day-of-week offsets + noise, with optional regime break ----
  const T = CAL.trend as { days: number; base: number; dowOffsets: number[]; noiseSd: number; startDate: string };
  const dowScale = params.trend.dowAmplitude / 0.4; // 0.4 is the calibrated default
  const start = new Date(`${T.startDate}T00:00:00Z`);
  const trendSeries: DayRecord[] = [];
  for (let d = 0; d < T.days; d++) {
    const day = new Date(start.getTime() + d * 86400000);
    const dow = day.getUTCDay(); // 0 = Sunday, matching trend.ts
    let value = T.base + T.dowOffsets[dow] * dowScale + rng.nextNormal(0, T.noiseSd);
    if (params.trend.regimeBreak && d >= T.days - params.trend.recentDays) {
      value += params.trend.regimeMagnitude;
    }
    trendSeries.push({
      date: day.toISOString().slice(0, 10),
      value: Math.max(0, parseFloat(value.toFixed(6))),
      dow,
    });
  }

  return { aRows, bRows, allRows, trendSeries, budgetRecords: [], isDefault: false };
}
