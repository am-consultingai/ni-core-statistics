/**
 * Bootstrapping routines (row-level and cluster-level).
 * Employs high-performance pre-aggregation for cluster bootstrap.
 */

import { createRng } from './rng';

/**
 * Finds the percentile of a sorted array with linear interpolation (Type 7).
 */
export function getPercentile(sorted: number[], p: number): number {
  const n = sorted.length;
  if (n === 0) return 0;
  if (n === 1) return sorted[0];
  
  const idx = p * (n - 1);
  const low = Math.floor(idx);
  const high = Math.ceil(idx);
  
  if (low === high) {
    return sorted[low];
  }
  return sorted[low] + (idx - low) * (sorted[high] - sorted[low]);
}

/**
 * Standard row-level bootstrap for a single sample mean.
 */
export function bootstrapMeanCI(
  x: number[],
  nBoot: number,
  seed: number,
  ciLevel = 0.95
): [number, number, number] {
  const n = x.length;
  if (n === 0) return [0, 0, 0];
  
  const rng = createRng(seed);
  const means = new Float64Array(nBoot);
  const mean = x.reduce((a, b) => a + b, 0) / n;

  for (let b = 0; b < nBoot; b++) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const idx = Math.floor(rng.next() * n);
      sum += x[idx];
    }
    means[b] = sum / n;
  }

  means.sort();

  const alpha = 1 - ciLevel;
  const lo = getPercentile(Array.from(means), alpha / 2);
  const hi = getPercentile(Array.from(means), 1 - alpha / 2);

  return [mean, lo, hi];
}

/**
 * Pre-aggregated cluster interface for super fast bootstrap resampling.
 */
interface ClusterSummary {
  sum: number;
  count: number;
}

function getClusterSummaries(values: number[], clusters: string[]): ClusterSummary[] {
  const map = new Map<string, ClusterSummary>();
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    const c = clusters[i];
    let s = map.get(c);
    if (!s) {
      s = { sum: 0, count: 0 };
      map.set(c, s);
    }
    s.sum += v;
    s.count += 1;
  }
  return Array.from(map.values());
}

/**
 * Cluster-aware bootstrap for a single sample mean, resampling clusters.
 */
export function clusterBootstrapMeanCI(
  values: number[],
  clusters: string[],
  nBoot: number,
  seed: number,
  ciLevel = 0.95
): [number, number, number] {
  const n = values.length;
  if (n === 0) return [0, 0, 0];
  
  const summaries = getClusterSummaries(values, clusters);
  const numClusters = summaries.length;
  if (numClusters === 0) return [0, 0, 0];

  const rng = createRng(seed);
  const means = new Float64Array(nBoot);
  const mean = values.reduce((a, b) => a + b, 0) / n;

  for (let b = 0; b < nBoot; b++) {
    let resampledSum = 0;
    let resampledCount = 0;
    
    for (let i = 0; i < numClusters; i++) {
      const idx = Math.floor(rng.next() * numClusters);
      const cell = summaries[idx];
      resampledSum += cell.sum;
      resampledCount += cell.count;
    }
    
    means[b] = resampledCount > 0 ? resampledSum / resampledCount : 0;
  }

  means.sort();

  const alpha = 1 - ciLevel;
  const lo = getPercentile(Array.from(means), alpha / 2);
  const hi = getPercentile(Array.from(means), 1 - alpha / 2);

  return [mean, lo, hi];
}

/**
 * Cluster-aware difference bootstrap for two independent samples.
 * Resamples clusters in Group A and Group B separately.
 */
export interface DiffCIResult {
  diff: number;
  diffLo: number;
  diffHi: number;
}

export function clusterBootstrapDiffCI(
  aVals: number[],
  aClusters: string[],
  bVals: number[],
  bClusters: string[],
  nBoot: number,
  seed: number,
  ciLevel = 0.95
): DiffCIResult {
  const nA = aVals.length;
  const nB = bVals.length;

  const meanA = nA > 0 ? aVals.reduce((sum, v) => sum + v, 0) / nA : 0;
  const meanB = nB > 0 ? bVals.reduce((sum, v) => sum + v, 0) / nB : 0;
  const diff = meanA - meanB;

  if (nA === 0 || nB === 0) {
    return { diff, diffLo: diff, diffHi: diff };
  }

  // Pre-aggregate clusters
  const aSummaries = getClusterSummaries(aVals, aClusters);
  const bSummaries = getClusterSummaries(bVals, bClusters);

  const numA = aSummaries.length;
  const numB = bSummaries.length;

  const rng = createRng(seed);
  const diffs = new Float64Array(nBoot);

  for (let b = 0; b < nBoot; b++) {
    // Resample A clusters
    let sumA = 0;
    let countA = 0;
    for (let i = 0; i < numA; i++) {
      const idx = Math.floor(rng.next() * numA);
      const cell = aSummaries[idx];
      sumA += cell.sum;
      countA += cell.count;
    }
    const resampledMeanA = countA > 0 ? sumA / countA : 0;

    // Resample B clusters
    let sumB = 0;
    let countB = 0;
    for (let i = 0; i < numB; i++) {
      const idx = Math.floor(rng.next() * numB);
      const cell = bSummaries[idx];
      sumB += cell.sum;
      countB += cell.count;
    }
    const resampledMeanB = countB > 0 ? sumB / countB : 0;

    diffs[b] = resampledMeanA - resampledMeanB;
  }

  diffs.sort();

  const alpha = 1 - ciLevel;
  const diffLo = getPercentile(Array.from(diffs), alpha / 2);
  const diffHi = getPercentile(Array.from(diffs), 1 - alpha / 2);

  return {
    diff,
    diffLo,
    diffHi,
  };
}

/**
 * Standard row-level difference bootstrap (non-clustered).
 */
export function rowBootstrapDiffCI(
  aVals: number[],
  bVals: number[],
  nBoot: number,
  seed: number,
  ciLevel = 0.95
): DiffCIResult {
  const nA = aVals.length;
  const nB = bVals.length;

  const meanA = nA > 0 ? aVals.reduce((sum, v) => sum + v, 0) / nA : 0;
  const meanB = nB > 0 ? bVals.reduce((sum, v) => sum + v, 0) / nB : 0;
  const diff = meanA - meanB;

  if (nA === 0 || nB === 0) {
    return { diff, diffLo: diff, diffHi: diff };
  }

  const rng = createRng(seed);
  const diffs = new Float64Array(nBoot);

  for (let b = 0; b < nBoot; b++) {
    let sumA = 0;
    for (let i = 0; i < nA; i++) {
      const idx = Math.floor(rng.next() * nA);
      sumA += aVals[idx];
    }
    const resampledMeanA = sumA / nA;

    let sumB = 0;
    for (let i = 0; i < nB; i++) {
      const idx = Math.floor(rng.next() * nB);
      sumB += bVals[idx];
    }
    const resampledMeanB = sumB / nB;

    diffs[b] = resampledMeanA - resampledMeanB;
  }

  diffs.sort();

  const alpha = 1 - ciLevel;
  const diffLo = getPercentile(Array.from(diffs), alpha / 2);
  const diffHi = getPercentile(Array.from(diffs), 1 - alpha / 2);

  return {
    diff,
    diffLo,
    diffHi,
  };
}
