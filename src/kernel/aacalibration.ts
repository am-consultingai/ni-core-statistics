/**
 * A/A calibration: how often does each test declare a difference when there is none?
 *
 * Both arms are generated from the SAME process with true effect zero, so every rejection
 * is provably a false positive. A correctly calibrated test rejects at alpha (5%). The
 * naive row-level t-test treats clustered click-outs as independent and over-fires; the
 * design-effect-corrected test does not.
 *
 * This is the measurement that turns "clustering matters" into a number.
 */

import { createRng } from './rng';
import { designEffect } from './cluster';
import { studentTCdf, probit } from './tests';

export interface AaResult {
  rounds: number;
  naiveRejects: number;
  clusterRejects: number;
  /** Mean realised design effect across simulated arms — a sanity check that clusters exist. */
  meanDeff: number;
}

export interface AaParams {
  rounds: number;
  armSize: number;
  clicksPerVisit: number;
  icc: number;
  zeroShare: number;
  seed: number;
  alpha: number;
}

/**
 * Build one arm of clustered, zero-inflated revenue.
 *
 * Cluster sizes are drawn so the MEAN is clicksPerVisit rather than being a fixed integer:
 * a mean of 1.31 means most visits carry one click and some carry two, which is what the
 * real data looks like. Rounding it to a constant would misstate the design effect.
 *
 * Both WHETHER a click converts and HOW MUCH it earns are driven by a single latent value
 * that carries the visit-level shock. Correlating only the magnitude leaves the dominant
 * variance component (the ~78% zeros) independent within a visit, which collapses the
 * realised ICC to nearly zero no matter what icc is requested — visitors who convert tend
 * to convert on every click-out of that visit, and that is the whole source of clustering.
 */
function generateArm(
  size: number,
  clicksPerVisit: number,
  icc: number,
  zeroShare: number,
  rng: ReturnType<typeof createRng>,
  tag: string
): { vals: number[]; cls: string[] } {
  const vals: number[] = [];
  const cls: string[] = [];
  const base = Math.max(1, Math.floor(clicksPerVisit));
  const extraProb = clicksPerVisit - base;
  const threshold = probit(zeroShare); // latent value above which a click converts
  const rho = Math.max(0, Math.min(1, icc));
  let v = 0;

  while (vals.length < size) {
    const clusterId = `${tag}_${v}`;
    // One shared shock per visit — this is what induces the intra-cluster correlation.
    const clusterVal = rng.nextNormal(0, 1.0);
    const thisSize = base + (rng.next() < extraProb ? 1 : 0);

    for (let c = 0; c < thisSize; c++) {
      if (vals.length >= size) break;
      const indVal = rng.nextNormal(0, 1.0);
      // Latent score: correlation rho between two clicks in the same visit.
      const z = clusterVal * Math.sqrt(rho) + indVal * Math.sqrt(1 - rho);
      const revenue = z > threshold ? Math.max(0.1, Math.exp(2.0 + z * 1.1)) : 0;
      vals.push(revenue);
      cls.push(clusterId);
    }
    v++;
  }

  return { vals, cls };
}

function meanVar(x: number[]): [number, number] {
  const n = x.length;
  let s = 0;
  for (let i = 0; i < n; i++) s += x[i];
  const m = s / n;
  let ss = 0;
  for (let i = 0; i < n; i++) ss += (x[i] - m) * (x[i] - m);
  return [m, n > 1 ? ss / (n - 1) : 0];
}

export function runAaCalibration(p: AaParams): AaResult {
  const rng = createRng(p.seed);
  let naiveRejects = 0;
  let clusterRejects = 0;
  let deffSum = 0;

  for (let round = 0; round < p.rounds; round++) {
    const armA = generateArm(p.armSize, p.clicksPerVisit, p.icc, p.zeroShare, rng, `a${round}`);
    const armB = generateArm(p.armSize, p.clicksPerVisit, p.icc, p.zeroShare, rng, `b${round}`);

    const [meanA, varA] = meanVar(armA.vals);
    const [meanB, varB] = meanVar(armB.vals);
    const nA = armA.vals.length;
    const nB = armB.vals.length;

    // Naive: every row treated as independent.
    const naiveSe = Math.sqrt(varA / nA + varB / nB);
    if (naiveSe > 0) {
      const naiveP = 2 * (1 - studentTCdf(Math.abs(meanA - meanB) / naiveSe, nA + nB - 2));
      if (naiveP < p.alpha) naiveRejects++;
    }

    // Cluster-aware: inflate each arm's squared standard error by its own design effect.
    const dA = designEffect(armA.vals, armA.cls);
    const dB = designEffect(armB.vals, armB.cls);
    deffSum += (dA.deff + dB.deff) / 2;

    const clusterSe = Math.sqrt((varA / nA) * dA.deff + (varB / nB) * dB.deff);
    if (clusterSe > 0) {
      const df = Math.max(2, dA.nEff + dB.nEff - 2);
      const clusterP = 2 * (1 - studentTCdf(Math.abs(meanA - meanB) / clusterSe, df));
      if (clusterP < p.alpha) clusterRejects++;
    }
  }

  return {
    rounds: p.rounds,
    naiveRejects,
    clusterRejects,
    meanDeff: p.rounds ? deffSum / p.rounds : 1,
  };
}
