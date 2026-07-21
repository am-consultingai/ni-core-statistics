/**
 * Shape statistics for click-level revenue analysis.
 */

export interface ShapeStats {
  n: number;
  mean: number;
  median: number;
  trimmedMean10: number;
  std: number;
  skew: number;
  zeroShare: number;
  top1Share: number;
  min: number;
  max: number;
}

export function describeShape(x: number[]): ShapeStats {
  const n = x.length;
  if (n === 0) {
    return {
      n: 0,
      mean: 0,
      median: 0,
      trimmedMean10: 0,
      std: 0,
      skew: 0,
      zeroShare: 0,
      top1Share: 0,
      min: 0,
      max: 0,
    };
  }

  // Basic stats
  const sum = x.reduce((a, b) => a + b, 0);
  const mean = sum / n;

  // Median
  const sorted = [...x].sort((a, b) => a - b);
  const mid = Math.floor(n / 2);
  const median = n % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

  // Trimmed Mean (10% from each tail)
  const trimCount = Math.floor(n * 0.10);
  const trimmedSlice = sorted.slice(trimCount, n - trimCount);
  const trimmedMean10 = trimmedSlice.length > 0 
    ? trimmedSlice.reduce((a, b) => a + b, 0) / trimmedSlice.length 
    : mean;

  // Standard deviation (ddof = 1) and Skewness
  let sumSqDiff = 0;
  let sumCubDiff = 0;
  for (let i = 0; i < n; i++) {
    const diff = x[i] - mean;
    sumSqDiff += diff * diff;
    sumCubDiff += diff * diff * diff;
  }

  const variance = n > 1 ? sumSqDiff / (n - 1) : 0;
  const std = Math.sqrt(variance);

  // Fisher-Pearson moment coefficient (biased form): g1 = m3 / m2^(1.5)
  // where m_k = (1/n) * sum((x_i - mean)^k)
  const m2 = sumSqDiff / n;
  const m3 = sumCubDiff / n;
  const skew = m2 > 0 ? m3 / Math.pow(m2, 1.5) : 0;

  // Zero share
  const zeroCount = x.filter((v) => v === 0).length;
  const zeroShare = zeroCount / n;

  // Top 1% share
  // Sum of elements at or above the 99th percentile, divided by total sum
  const p99Index = Math.max(0, Math.floor(n * 0.99));
  const p99Value = sorted[p99Index];
  const top1Sum = x.filter((v) => v >= p99Value).reduce((a, b) => a + b, 0);
  const top1Share = sum > 0 ? top1Sum / sum : 0;

  const min = sorted[0];
  const max = sorted[n - 1];

  return {
    n,
    mean,
    median,
    trimmedMean10,
    std,
    skew,
    zeroShare,
    top1Share,
    min,
    max,
  };
}
