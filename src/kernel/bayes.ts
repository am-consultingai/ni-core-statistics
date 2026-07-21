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

/**
 * Canonical priors (§3.1): each partner's own history in this channel, before the
 * drill-down month. Variances are design-effect-inflated squared standard errors —
 * click-outs share visits, so nominal ones would overstate what history tells us.
 */
export const CANONICAL_PRIORS = {
  a: { mean: 7.8483, se2: 0.60234, n: 1445 },
  b: { mean: 10.7869, se2: 0.64793, n: 2748 },
};

export interface BayesArm {
  post: PosteriorResult;
  wPrior: number;
  wData: number;
  priorWeight: number;
  dataWeight: number;
  priorMean: number;
  priorSe2: number;
}

export interface BayesComparison {
  a: BayesArm;
  b: BayesArm;
  probABetter: number;
  loss: { chooseA: number; chooseB: number };
  flipped: boolean;
  decisive: boolean;
  usePrior: boolean;
}

/**
 * The single Bayes computation for the page.
 *
 * One conjugate update PER PARTNER (each partner's own history is its own prior), then a
 * comparison of the two posteriors. Previously App.tsx and Section 5 each ran their own
 * version with different priors and disagreed — the header reported P(A>B) = 0.0% while
 * the section displayed 3.6%. There must be exactly one of these.
 */
export function bayesCompare(
  aMean: number,
  aSe2: number,
  bMean: number,
  bSe2: number,
  strength: number,
  usePrior: boolean
): BayesComparison {
  const s = Math.max(0.01, strength);

  const arm = (mean: number, se2: number, prior: { mean: number; se2: number }): BayesArm => {
    if (!usePrior) {
      const se = Math.sqrt(se2);
      return {
        post: { mean, variance: se2, se, lo: mean - 1.96 * se, hi: mean + 1.96 * se },
        wPrior: 0,
        wData: 1 / se2,
        priorWeight: 0,
        dataWeight: 1,
        priorMean: prior.mean,
        priorSe2: prior.se2 / s,
      };
    }
    const priorSe2 = prior.se2 / s;
    const wPrior = 1 / priorSe2;
    const wData = 1 / se2;
    return {
      post: posteriorFromPrior(prior.mean, priorSe2, mean, se2),
      wPrior,
      wData,
      priorWeight: wPrior / (wPrior + wData),
      dataWeight: wData / (wPrior + wData),
      priorMean: prior.mean,
      priorSe2,
    };
  };

  const a = arm(aMean, aSe2, CANONICAL_PRIORS.a);
  const b = arm(bMean, bSe2, CANONICAL_PRIORS.b);
  const probABetter = pBetter(a.post.mean, a.post.variance, b.post.mean, b.post.variance);

  return {
    a,
    b,
    probABetter,
    loss: expectedLoss(a.post.mean, a.post.variance, b.post.mean, b.post.variance),
    flipped: aMean > bMean !== a.post.mean > b.post.mean,
    decisive: probABetter >= 0.9 || probABetter <= 0.1,
    usePrior,
  };
}

export interface BayesEvidence {
  pH: number;          // P(H)    — prior: A better, from history alone
  pEgivenH: number;    // P(E|H)  — chance of this month if A really is better
  pEgivenNotH: number; // P(E|¬H) — chance of this month if B really is better
  pE: number;          // P(E)    — chance of this month overall
  pHgivenE: number;    // P(H|E)  — the answer
  priorOddsAgainst: number;
  likelihoodRatio: number;
  postOddsAgainst: number;
}

/**
 * The four terms of Bayes' theorem for
 *   H = "A's true EPC is higher than B's",  E = "this month's observed slice means".
 *
 * All closed form, so sliders can drive it — no simulation:
 *   P(E)   = the two marginal likelihoods multiplied (the arms are independent)
 *   P(H)   = prior probability A > B, from the two priors alone
 *   P(H|E) = posterior probability A > B, from the two posteriors
 *   P(E|H) is recovered from the theorem itself: P(H|E)·P(E)/P(H)
 *
 * H is COMPOSITE — every way A could be ahead, not one point value. Collapsing it to a
 * single point (A at its historical mean) makes the evidence look overwhelming and yields
 * ~1.5% instead of 3.6%.
 */
export function bayesEvidence(
  aMean: number,
  aSe2: number,
  bMean: number,
  bSe2: number,
  strength: number,
  usePrior: boolean
): BayesEvidence {
  const s = Math.max(0.01, strength);
  const pa = { mean: CANONICAL_PRIORS.a.mean, se2: CANONICAL_PRIORS.a.se2 / s };
  const pb = { mean: CANONICAL_PRIORS.b.mean, se2: CANONICAL_PRIORS.b.se2 / s };

  const dens = (x: number, mean: number, variance: number) =>
    Math.exp(-((x - mean) * (x - mean)) / (2 * variance)) / Math.sqrt(2 * Math.PI * variance);

  const pHgivenE = bayesCompare(aMean, aSe2, bMean, bSe2, strength, usePrior).probABetter;

  if (!usePrior) {
    return {
      pH: 0.5,
      pEgivenH: NaN,
      pEgivenNotH: NaN,
      pE: NaN,
      pHgivenE,
      priorOddsAgainst: 1,
      likelihoodRatio: NaN,
      postOddsAgainst: (1 - pHgivenE) / Math.max(1e-12, pHgivenE),
    };
  }

  const pE = dens(aMean, pa.mean, pa.se2 + aSe2) * dens(bMean, pb.mean, pb.se2 + bSe2);
  const pH = normalCdf((pa.mean - pb.mean) / Math.sqrt(pa.se2 + pb.se2));
  const pEgivenH = (pHgivenE * pE) / Math.max(1e-12, pH);
  const pEgivenNotH = ((1 - pHgivenE) * pE) / Math.max(1e-12, 1 - pH);

  return {
    pH,
    pEgivenH,
    pEgivenNotH,
    pE,
    pHgivenE,
    priorOddsAgainst: (1 - pH) / Math.max(1e-12, pH),
    likelihoodRatio: pEgivenH / Math.max(1e-12, pEgivenNotH),
    postOddsAgainst: (1 - pHgivenE) / Math.max(1e-12, pHgivenE),
  };
}
