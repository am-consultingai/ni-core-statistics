/**
 * Correlation utilities (Pearson and Spearman) with tie-corrected ranks and p-values.
 */

import { studentTCdf } from './tests';

export interface CorrelationResult {
  rho: number;
  pValue: number;
}

/**
 * Computes Pearson correlation coefficient and its two-sided p-value.
 */
export function pearson(x: number[], y: number[]): CorrelationResult {
  const n = x.length;
  if (n < 3) return { rho: 0, pValue: 1 };

  const meanX = x.reduce((a, b) => a + b, 0) / n;
  const meanY = y.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let denX = 0;
  let denY = 0;

  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  if (denX === 0 || denY === 0) {
    return { rho: 0, pValue: 1 };
  }

  const rho = num / Math.sqrt(denX * denY);
  
  // Bound rho
  const boundedRho = Math.max(-0.9999, Math.min(0.9999, rho));

  // t = rho * sqrt((n - 2) / (1 - rho^2))
  const t = boundedRho * Math.sqrt((n - 2) / (1 - boundedRho * boundedRho));
  const pValue = 2 * (1 - studentTCdf(Math.abs(t), n - 2));

  return {
    rho,
    pValue: isNaN(pValue) ? 1 : pValue,
  };
}

/**
 * Helper to assign midranks to an array (handles ties correctly).
 */
export function assignMidranks(arr: number[]): number[] {
  const n = arr.length;
  const entries = arr.map((val, idx) => ({ val, idx }));
  
  // Sort ascending
  entries.sort((a, b) => a.val - b.val);

  const ranks = new Array<number>(n);
  let i = 0;
  while (i < n) {
    let j = i + 1;
    while (j < n && entries[j].val === entries[i].val) {
      j++;
    }
    
    // Midrank formula
    const midrank = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) {
      ranks[entries[k].idx] = midrank;
    }
    i = j;
  }

  return ranks;
}

/**
 * Computes Spearman rank correlation coefficient and its two-sided p-value.
 */
export function spearman(x: number[], y: number[]): CorrelationResult {
  const n = x.length;
  if (n < 3) return { rho: 0, pValue: 1 };

  const rankX = assignMidranks(x);
  const rankY = assignMidranks(y);

  return pearson(rankX, rankY);
}
