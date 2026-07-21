/**
 * Bayesian analytics: prior updates, P(better), and Expected Loss.
 */

import { normalCdf } from './tests';

// Standard normal probability density function (PDF)
export function normalPdf(z: number): number {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

export interface PosteriorResult {
  mean: number;
  variance: number;
  se: number;
  lo: number;
  hi: number;
}

/**
 * Computes mean, sample variance / n (se2), and n.
 * Optionally scales standard error by a design effect (deff) to make it cluster-aware.
 */
export function meanAndSe2(x: number[], deff = 1): [number, number, number] {
  const n = x.length;
  if (n === 0) return [0, Infinity, 0];
  if (n === 1) return [x[0], Infinity, 1];

  const mean = x.reduce((a, b) => a + b, 0) / n;
  const variance = x.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / (n - 1);
  
  // se2 is standard error squared: var / n
  // Cluster-aware: multiply standard error squared by design effect (deff)
  const se2 = (variance / n) * deff;

  return [mean, se2, n];
}

/**
 * Performs conjugate normal-normal Bayesian update.
 * posterior variance = 1 / (1 / prior_var + 1 / data_var)
 * posterior mean = (prior_mean / prior_var + data_mean / data_var) * posterior_var
 */
export function posteriorFromPrior(
  priorMean: number,
  priorSe2: number,
  dataMean: number,
  dataSe2: number
): PosteriorResult {
  // Guard against zero variances or uninformative states
  const wPrior = priorSe2 === 0 ? Infinity : 1 / priorSe2;
  const wData = dataSe2 === 0 ? Infinity : 1 / dataSe2;

  if (wPrior === Infinity && wData === Infinity) {
    return { mean: dataMean, variance: 0, se: 0, lo: dataMean, hi: dataMean };
  }
  if (!isFinite(wPrior)) {
    return { mean: priorMean, variance: priorSe2, se: Math.sqrt(priorSe2), lo: priorMean - 1.96 * Math.sqrt(priorSe2), hi: priorMean + 1.96 * Math.sqrt(priorSe2) };
  }
  if (!isFinite(wData)) {
    return { mean: dataMean, variance: dataSe2, se: Math.sqrt(dataSe2), lo: dataMean - 1.96 * Math.sqrt(dataSe2), hi: dataMean + 1.96 * Math.sqrt(dataSe2) };
  }

  const variance = 1 / (wPrior + wData);
  const mean = (priorMean * wPrior + dataMean * wData) * variance;
  const se = Math.sqrt(variance);
  
  const lo = mean - 1.96 * se;
  const hi = mean + 1.96 * se;

  return {
    mean,
    variance,
    se,
    lo,
    hi,
  };
}

/**
 * Probability that Arm A is better than Arm B, assuming normal posteriors.
 * P(A > B) = Phi((meanA - meanB) / sqrt(varA + varB))
 */
export function pBetter(meanA: number, varA: number, meanB: number, varB: number): number {
  const totVar = varA + varB;
  if (totVar <= 0) {
    return meanA > meanB ? 1 : 0;
  }
  const z = (meanA - meanB) / Math.sqrt(totVar);
  return normalCdf(z);
}

/**
 * Expected loss (risk) of choosing each arm under the normal posterior.
 * If we choose B, the loss if A is actually better is E[max(0, A - B)].
 * 
 * E[max(0, X)] = mu * Phi(mu/sigma) + sigma * phi(mu/sigma) for X ~ N(mu, sigma^2)
 * For choosing B, mu = meanA - meanB, sigma = sqrt(varA + varB)
 * For choosing A, mu = meanB - meanA, sigma = sqrt(varA + varB)
 */
export function expectedLoss(
  meanA: number,
  varA: number,
  meanB: number,
  varB: number
): { chooseA: number; chooseB: number } {
  const totVar = varA + varB;
  if (totVar <= 0) {
    return {
      chooseA: meanB > meanA ? meanB - meanA : 0,
      chooseB: meanA > meanB ? meanA - meanB : 0,
    };
  }

  const sigma = Math.sqrt(totVar);
  const mu = meanA - meanB;

  // Expected loss of choosing B (i.e. of missing out on A being superior)
  const zB = mu / sigma;
  const chooseB = mu * normalCdf(zB) + sigma * normalPdf(zB);

  // Expected loss of choosing A (i.e. of missing out on B being superior)
  const zA = -mu / sigma;
  const chooseA = -mu * normalCdf(zA) + sigma * normalPdf(zA);

  return {
    chooseA,
    chooseB,
  };
}
