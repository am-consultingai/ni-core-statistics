/**
 * Pearson correlation, used in § 2 to DETECT correlated visits: correlate two click-outs that
 * share a visit against two that don't. Same-visit pairs move together (r ≈ 0.58 on the real
 * slice); random pairs don't (r ≈ 0). That contrast is the intra-class correlation the design
 * effect is built on.
 */

export function pearson(x: number[], y: number[]): number {
  const n = x.length;
  if (n < 2) return 0;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i++) {
    mx += x[i];
    my += y[i];
  }
  mx /= n;
  my /= n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) return 0;
  return sxy / Math.sqrt(sxx * syy);
}

/** Fractional ranks with ties averaged (midranks). */
export function ranks(a: number[]): number[] {
  const order = a.map((v, i) => [v, i] as [number, number]).sort((p, q) => p[0] - q[0]);
  const r = new Array<number>(a.length);
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j < order.length && order[j][0] === order[i][0]) j++;
    const mid = (i + j - 1) / 2 + 1; // 1-based average rank
    for (let k = i; k < j; k++) r[order[k][1]] = mid;
    i = j;
  }
  return r;
}

/**
 * Spearman rank correlation = Pearson on the ranks. Measures MONOTONIC association, so it is
 * unmoved by outliers and by monotonic non-linearity — where Pearson (which only sees straight
 * lines) breaks. Its own weakness is heavy ties (e.g. 79% zeros), which flatten the ranks.
 */
export function spearman(x: number[], y: number[]): number {
  return pearson(ranks(x), ranks(y));
}
