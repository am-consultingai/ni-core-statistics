/**
 * Trend analysis for detecting seasonality, outliers, and regime breaks.
 */

export interface TrendDataPoint {
  date: string; // e.g., '2026-05-01'
  value: number; // e.g., EPC value
  dow: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
}

export interface TrendResult {
  nDays: number;
  insufficient?: boolean;
  latestDate: string;
  dow: number;
  latest: number;
  monthMean: number;
  monthStd: number;
  bandLo: number;
  bandHi: number;
  withinBand: boolean;
  dowMean: number;
  dowStd: number;
  dowWithin: boolean;
  recentMean: number;
  priorMean: number;
  regimeZ: number;
  regimeBreak: boolean;
}

export function trendCheck(
  series: TrendDataPoint[],
  options = { recentDays: 7 }
): TrendResult {
  const nDays = series.length;
  if (nDays < 3) {
    return {
      nDays,
      insufficient: true,
      latestDate: '',
      dow: 0,
      latest: 0,
      monthMean: 0,
      monthStd: 0,
      bandLo: 0,
      bandHi: 0,
      withinBand: true,
      dowMean: 0,
      dowStd: 0,
      dowWithin: true,
      recentMean: 0,
      priorMean: 0,
      regimeZ: 0,
      regimeBreak: false,
    };
  }

  // Sort by date ascending to ensure proper time ordering
  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date));
  
  const latestPoint = sorted[nDays - 1];
  const latestDate = latestPoint.date;
  const latest = latestPoint.value;
  const dow = latestPoint.dow;

  // Month mean and std (all days)
  const values = sorted.map((p) => p.value);
  const monthMean = values.reduce((a, b) => a + b, 0) / nDays;
  const monthSumSqDiff = values.reduce((sum, v) => sum + Math.pow(v - monthMean, 2), 0);
  const monthStd = Math.sqrt(monthSumSqDiff / (nDays - 1));

  const bandLo = monthMean - 2 * monthStd;
  const bandHi = monthMean + 2 * monthStd;
  const withinBand = latest >= bandLo && latest <= bandHi;

  // Day of week baseline (for same weekday)
  const dowPoints = sorted.filter((p) => p.dow === dow);
  const dowValues = dowPoints.map((p) => p.value);
  const dowMean = dowValues.reduce((a, b) => a + b, 0) / dowPoints.length;
  const dowSumSqDiff = dowValues.reduce((sum, v) => sum + Math.pow(v - dowMean, 2), 0);
  const dowStd = dowPoints.length > 1 ? Math.sqrt(dowSumSqDiff / (dowPoints.length - 1)) : 0;
  
  const dowBandLo = dowMean - 2 * dowStd;
  const dowBandHi = dowMean + 2 * dowStd;
  const dowWithin = dowStd === 0 ? true : (latest >= dowBandLo && latest <= dowBandHi);

  // Recent vs prior regime break check
  const recentLen = Math.min(options.recentDays, nDays - 1);
  const recentPoints = sorted.slice(nDays - recentLen);
  const priorPoints = sorted.slice(0, nDays - recentLen);

  const recentMean = recentPoints.reduce((sum, p) => sum + p.value, 0) / recentLen;
  
  const priorLen = priorPoints.length;
  const priorValues = priorPoints.map((p) => p.value);
  const priorMean = priorValues.reduce((sum, v) => sum + v, 0) / priorLen;
  const priorSumSqDiff = priorValues.reduce((sum, v) => sum + Math.pow(v - priorMean, 2), 0);
  const priorStd = priorLen > 1 ? Math.sqrt(priorSumSqDiff / (priorLen - 1)) : 1.0; // fallback

  // regimeZ = (recentMean − priorMean) / (priorStd / √len(recent))
  let regimeZ = 0;
  if (priorStd > 0 && recentLen > 0) {
    regimeZ = (recentMean - priorMean) / (priorStd / Math.sqrt(recentLen));
  }
  const regimeBreak = Math.abs(regimeZ) > 2;

  return {
    nDays,
    latestDate,
    dow,
    latest,
    monthMean,
    monthStd,
    bandLo,
    bandHi,
    withinBand,
    dowMean,
    dowStd,
    dowWithin,
    recentMean,
    priorMean,
    regimeZ,
    regimeBreak,
  };
}
