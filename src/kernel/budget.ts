/**
 * Budget and economic metrics (conversion, EPV, CPV, profit per visit).
 */

import { bootstrapMeanCI } from './bootstrap';

export interface BudgetGroupResult {
  channel: string;
  platform: string;
  visits: number;
  convPct: number;
  epv: number;
  epvLo: number;
  epvHi: number;
  cpv: number;
  profit: number;
}

// Canonical budget table fixtures for default state (§3.2)
export const DEFAULT_BUDGET_TABLE: BudgetGroupResult[] = [
  { channel: 'Organic', platform: 'desktop', visits: 15209, convPct: 9.87, epv: 3.426, epvLo: 3.07, epvHi: 3.82, cpv: 0.056, profit: 3.370 },
  { channel: 'Organic', platform: 'mobile', visits: 21041, convPct: 10.26, epv: 3.135, epvLo: 2.89, epvHi: 3.41, cpv: 0.065, profit: 3.069 },
  { channel: 'Bing', platform: 'desktop', visits: 19931, convPct: 8.89, epv: 3.011, epvLo: 2.77, epvHi: 3.26, cpv: 2.361, profit: 0.651 },
  { channel: 'Bing', platform: 'mobile', visits: 19249, convPct: 8.97, epv: 3.190, epvLo: 2.91, epvHi: 3.49, cpv: 2.581, profit: 0.609 },
  { channel: 'Social', platform: 'desktop', visits: 6052, convPct: 7.12, epv: 1.137, epvLo: 0.97, epvHi: 1.31, cpv: 0.962, profit: 0.175 },
  { channel: 'Google', platform: 'desktop', visits: 36002, convPct: 10.05, epv: 3.135, epvLo: 2.95, epvHi: 3.32, cpv: 2.975, profit: 0.159 },
  { channel: 'Social', platform: 'mobile', visits: 21734, convPct: 8.23, epv: 1.392, epvLo: 1.29, epvHi: 1.50, cpv: 1.310, profit: 0.082 },
  { channel: 'Google', platform: 'mobile', visits: 45316, convPct: 9.90, epv: 3.097, epvLo: 2.94, epvHi: 3.27, cpv: 3.390, profit: -0.293 }
];

export interface RawVisitRecord {
  channel: string;
  platform: string;
  converted: boolean;
  revenue: number;
}

/**
 * Baseline CPVs corresponding to the default state (§3.2).
 */
export const BASELINE_CPVS: Record<string, number> = {
  'Organic_desktop': 0.056,
  'Organic_mobile': 0.065,
  'Bing_desktop': 2.361,
  'Bing_mobile': 2.581,
  'Social_desktop': 0.962,
  'Google_desktop': 2.975,
  'Social_mobile': 1.310,
  'Google_mobile': 3.390,
};

/**
 * Computes the budget table dynamically from raw visit records,
 * re-seeding the bootstrap at 42 for each group for exact determinism.
 */
export function computeBudgetTable(
  records: RawVisitRecord[],
  cpcMultiplier = 1.0,
  nBoot = 1000,
  seed = 42
): BudgetGroupResult[] {
  // Group records by channel + platform
  const groups = new Map<string, RawVisitRecord[]>();
  
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    const key = `${r.channel}_${r.platform}`;
    let g = groups.get(key);
    if (!g) {
      g = [];
      groups.set(key, g);
    }
    g.push(r);
  }

  const results: BudgetGroupResult[] = [];

  for (const [key, grpRecords] of groups.entries()) {
    const idx = key.indexOf('_');
    const channel = key.substring(0, idx);
    const platform = key.substring(idx + 1);

    const visits = grpRecords.length;
    if (visits === 0) continue;

    const convCount = grpRecords.filter((r) => r.converted).length;
    const convPct = (convCount / visits) * 100;

    const revenues = grpRecords.map((r) => r.revenue);
    
    // Bootstrap confidence interval for EPV
    // Re-seed at 42 + hash of key for group-specific determinism
    const groupSeed = seed + key.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const [epv, epvLo, epvHi] = bootstrapMeanCI(revenues, nBoot, groupSeed);

    // Baseline CPV
    const baseCpv = BASELINE_CPVS[key] || 0;
    const cpv = baseCpv * cpcMultiplier;
    const profit = epv - cpv;

    results.push({
      channel,
      platform,
      visits,
      convPct,
      epv,
      epvLo,
      epvHi,
      cpv,
      profit,
    });
  }

  // Sort by profit descending
  return results.sort((a, b) => b.profit - a.profit);
}
