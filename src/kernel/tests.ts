/**
 * Statistical hypothesis tests: Welch's t-test, Mann-Whitney U, Cohen's d.
 */

// Standard normal cumulative distribution function approximation (error function-based)
export function normalCdf(x: number): number {
  // Constants for approximation
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x) / Math.sqrt(2.0);

  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);

  return 0.5 * (1.0 + sign * y);
}

/**
 * Approximate Student's t cumulative distribution function.
 * Since df is typically large (>30) in our usage, we can use the normal-approximation 
 * or the Hill-Davis approximation for high accuracy.
 */
export function studentTCdf(t: number, df: number): number {
  if (df <= 0) return 0.5;
  if (df > 1000) {
    return normalCdf(t); // High degrees of freedom converge to normal
  }

  // A very reliable numerical approximation for Student's t CDF
  const x = df / (df + t * t);
  // Simple regularized incomplete beta approximation for standard Student's t:
  // For small to medium df, we can use a standard series or a normal approximation with correction:
  // t-dist normal approximation by Peizer and Pratt
  const sign = t < 0 ? -1 : 1;
  const absT = Math.abs(t);
  
  // Cornish-Fisher expansion for t-distribution quantile or CDF:
  const z = absT * (1 - 1 / (4 * df)) / Math.sqrt(1 + absT * absT / (2 * df));
  const p = normalCdf(z);
  
  return sign < 0 ? 1 - p : p;
}

/**
 * Inverse standard normal CDF (Acklam's rational approximation, ~1e-9 absolute error).
 * Needed to place the zero-inflation threshold on a latent scale.
 */
export function probit(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
             1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
             6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
             -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pLow = 0.02425;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
           ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - pLow) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const q = p - 0.5;
  const r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
         (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}


export interface TestResult {
  statistic: number;
  pValue: number;
  meanA: number;
  meanB: number;
}

/**
 * Welch's unequal-variance t-test.
 */
export function welchT(a: number[], b: number[]): TestResult {
  const nA = a.length;
  const nB = b.length;

  if (nA < 2 || nB < 2) {
    return { statistic: 0, pValue: 1, meanA: nA > 0 ? a[0] : 0, meanB: nB > 0 ? b[0] : 0 };
  }

  const meanA = a.reduce((sum, v) => sum + v, 0) / nA;
  const meanB = b.reduce((sum, v) => sum + v, 0) / nB;

  const varA = a.reduce((sum, v) => sum + Math.pow(v - meanA, 2), 0) / (nA - 1);
  const varB = b.reduce((sum, v) => sum + Math.pow(v - meanB, 2), 0) / (nB - 1);

  if (varA === 0 && varB === 0) {
    return { statistic: 0, pValue: meanA === meanB ? 1 : 0, meanA, meanB };
  }

  const se2A = varA / nA;
  const se2B = varB / nB;

  const t = (meanA - meanB) / Math.sqrt(se2A + se2B);
  
  // Satterthwaite equation for degrees of freedom
  const num = Math.pow(se2A + se2B, 2);
  const den = (Math.pow(se2A, 2) / (nA - 1)) + (Math.pow(se2B, 2) / (nB - 1));
  const df = num / den;

  const pVal = 2 * (1 - studentTCdf(Math.abs(t), df));

  return {
    statistic: t,
    pValue: isNaN(pVal) ? 1 : pVal,
    meanA,
    meanB,
  };
}

/**
 * Mann-Whitney U test with tie and continuity correction.
 */
export function mannWhitneyU(a: number[], b: number[]): TestResult {
  const nA = a.length;
  const nB = b.length;

  const meanA = nA > 0 ? a.reduce((sum, v) => sum + v, 0) / nA : 0;
  const meanB = nB > 0 ? b.reduce((sum, v) => sum + v, 0) / nB : 0;

  if (nA === 0 || nB === 0) {
    return { statistic: 0, pValue: 1, meanA, meanB };
  }

  // Combine and rank both groups
  interface Entry {
    val: number;
    group: 'A' | 'B';
    originalIndex: number;
  }

  const combined: Entry[] = [];
  for (let i = 0; i < nA; i++) combined.push({ val: a[i], group: 'A', originalIndex: i });
  for (let i = 0; i < nB; i++) combined.push({ val: b[i], group: 'B', originalIndex: i });

  // Stable sort by value ascending
  combined.sort((x, y) => {
    if (x.val !== y.val) return x.val - y.val;
    return x.group.localeCompare(y.group); // Stable ordering
  });

  const N = nA + nB;
  const ranks = new Float64Array(N);
  
  // Assign midranks for ties
  let i = 0;
  const tieGroups: number[] = []; // Count of ties in each group
  
  while (i < N) {
    let j = i + 1;
    while (j < N && combined[j].val === combined[i].val) {
      j++;
    }
    
    // Ranks for indices i to j-1 are (i+1) to j.
    // Midrank is sum(i+1 ... j) / (j-i) = (i+1 + j) / 2
    const midrank = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) {
      ranks[k] = midrank;
    }
    
    if (j - i > 1) {
      tieGroups.push(j - i);
    }
    
    i = j;
  }

  // Sum of ranks for Group A
  let rankSumA = 0;
  for (let k = 0; k < N; k++) {
    if (combined[k].group === 'A') {
      rankSumA += ranks[k];
    }
  }

  // U statistic
  const U1 = rankSumA - (nA * (nA + 1)) / 2;
  const U2 = nA * nB - U1;
  const U = Math.min(U1, U2);

  // Normal approximation for large sample size
  const meanU = (nA * nB) / 2;

  // Tie correction for standard deviation
  // stdU = sqrt( (n1 * n2 / 12) * [ (n1 + n2 + 1) - sum(t_i^3 - t_i) / ((n1 + n2) * (n1 + n2 - 1)) ] )
  let tieSum = 0;
  for (let t = 0; t < tieGroups.length; t++) {
    const ti = tieGroups[t];
    tieSum += (ti * ti * ti - ti);
  }

  const totalN = nA + nB;
  let varU = (nA * nB) / 12;
  if (totalN > 1) {
    const correction = 1 - tieSum / (totalN * totalN * totalN - totalN);
    varU *= (totalN + 1) * correction;
  } else {
    varU *= (totalN + 1);
  }
  const stdU = Math.sqrt(varU);

  if (stdU === 0) {
    return { statistic: U, pValue: 1, meanA, meanB };
  }

  // Two-sided test with continuity correction
  // z = (abs(U - meanU) - 0.5) / stdU
  const diff = U - meanU;
  const z = (Math.abs(diff) - 0.5) / stdU;
  
  const pValue = 2 * (1 - normalCdf(z));

  return {
    statistic: U,
    pValue: isNaN(pValue) ? 1 : pValue,
    meanA,
    meanB,
  };
}

/**
 * Standardized mean difference (Cohen's d).
 */
export function cohensD(a: number[], b: number[]): number {
  const nA = a.length;
  const nB = b.length;

  if (nA < 2 || nB < 2) return 0;

  const meanA = a.reduce((sum, v) => sum + v, 0) / nA;
  const meanB = b.reduce((sum, v) => sum + v, 0) / nB;

  const varA = a.reduce((sum, v) => sum + Math.pow(v - meanA, 2), 0) / (nA - 1);
  const varB = b.reduce((sum, v) => sum + Math.pow(v - meanB, 2), 0) / (nB - 1);

  const pooledVar = ((nA - 1) * varA + (nB - 1) * varB) / (nA + nB - 2);
  if (pooledVar <= 0) return 0;

  return (meanA - meanB) / Math.sqrt(pooledVar);
}

/**
 * Two proportion z-test.
 */
export function twoPropZTest(k1: number, n1: number, k2: number, n2: number) {
  if (n1 === 0 || n2 === 0) {
    return { p1: 0, p2: 0, diff: 0, z: 0, pValue: 1 };
  }
  const p1 = k1 / n1;
  const p2 = k2 / n2;
  const diff = p1 - p2;
  const pPooled = (k1 + k2) / (n1 + n2);
  
  if (pPooled <= 0 || pPooled >= 1) {
    return { p1, p2, diff, z: 0, pValue: 1 };
  }

  const se = Math.sqrt(pPooled * (1 - pPooled) * (1 / n1 + 1 / n2));
  const z = diff / se;
  const pValue = 2 * (1 - normalCdf(Math.abs(z)));

  return {
    p1,
    p2,
    diff,
    z,
    pValue,
  };
}

/**
 * Wilson score interval for proportions.
 */
export function wilsonCI(k: number, n: number, confidence = 0.95): [number, number, number] {
  if (n === 0) return [0, NaN, NaN];
  const p = k / n;
  
  // Quantile for standard normal
  const alpha = 1 - confidence;
  // Approximation of normal PPF (inverse CDF) at 1 - alpha/2
  // For 95% CI, z is 1.95996
  const z = confidence === 0.95 ? 1.95996 : 1.64485; // Default support for 95% and 90%

  const denom = 1 + (z * z) / n;
  const center = p + (z * z) / (2 * n);
  const spread = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));

  const lo = Math.max(0, (center - spread) / denom);
  const hi = Math.min(1, (center + spread) / denom);

  return [p, lo, hi];
}
