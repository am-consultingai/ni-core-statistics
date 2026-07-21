/**
 * Cluster analysis for non-independent clickouts.
 * Computes Intraclass Correlation (ICC) and Design Effect (deff).
 */

export interface ClusterStats {
  n: number;
  k: number;
  mbar: number;
  icc: number;
  deff: number;
  nEff: number;
}

/**
 * Computes ICC using one-way ANOVA random-effects model.
 * 
 * @param values The observation values (e.g., revenues)
 * @param clusters The cluster IDs (e.g., visit IDs) corresponding to each observation
 */
export function designEffect(values: number[], clusters: string[]): ClusterStats {
  const n = values.length;
  if (n === 0) {
    return { n: 0, k: 0, mbar: 0, icc: 0, deff: 1, nEff: 0 };
  }

  // Group by cluster
  const clusterSum = new Map<string, number>();
  const clusterSize = new Map<string, number>();
  let grandSum = 0;
  let sumSq = 0;

  for (let i = 0; i < n; i++) {
    const val = values[i];
    const cl = clusters[i];
    
    grandSum += val;
    sumSq += val * val;

    clusterSum.set(cl, (clusterSum.get(cl) || 0) + val);
    clusterSize.set(cl, (clusterSize.get(cl) || 0) + 1);
  }

  const k = clusterSum.size;
  const mbar = n / k;

  if (k <= 1 || n <= k) {
    return { n, k, mbar, icc: 0, deff: 1, nEff: n };
  }

  const grandMean = grandSum / n;

  // Compute SSB and SSW
  let sumOfClusterTerms = 0;
  let sumOfSizesSq = 0;

  for (const [cl, size] of clusterSize.entries()) {
    const sumVal = clusterSum.get(cl)!;
    sumOfClusterTerms += (sumVal * sumVal) / size;
    sumOfSizesSq += size * size;
  }

  const SSB = sumOfClusterTerms - (grandSum * grandSum) / n;
  const SSW = sumSq - sumOfClusterTerms;

  const MSB = SSB / (k - 1);
  const MSW = SSW / (n - k);

  // n0 is the weighted average cluster size
  // n0 = (n - sum(m_i^2) / n) / (k - 1)
  const n0 = (n - sumOfSizesSq / n) / (k - 1);

  // ICC formula
  let icc = 0;
  if (MSB > MSW) {
    icc = (MSB - MSW) / (MSB + (n0 - 1) * MSW);
  }
  icc = Math.max(0, Math.min(1, icc)); // Bound between 0 and 1

  const deff = 1 + (mbar - 1) * icc;
  const nEff = n / deff;

  return {
    n,
    k,
    mbar,
    icc,
    deff,
    nEff,
  };
}
