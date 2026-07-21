/**
 * Global application state, parameters, and action reducers.
 * Implements the state model defined in §8.
 */

export interface SliceParams {
  channel: string;
  month: string;
  partnerA: string;
  partnerB: string;
}

export interface ShapeParams {
  n: number;
  zeroInflation: number;
  tailShape: number; // 1 to 10 scale
  trimWhales: boolean;
}

export interface ClusterParams {
  clicksPerVisit: number;
  icc: number;
}

export interface TestParams {
  trueEffect: number;
  test: 'welch' | 'mannwhitney' | 'bootstrap';
  cluster: boolean;
  nBoot: number;
  ciLevel: number;
}

export interface PriorParams {
  source: 'none' | 'other-slice' | 'prior-month';
  strength: number; // weight of prior
}

export interface TrendParams {
  regimeBreak: boolean;
  regimeMagnitude: number;
  dowAmplitude: number;
  recentDays: number;
}

export interface EconomicsParams {
  cpc: number;
  groupBy: string[];
}

export interface AppState {
  slice: SliceParams;
  shape: ShapeParams;
  cluster: ClusterParams;
  test: TestParams;
  prior: PriorParams;
  trend: TrendParams;
  economics: EconomicsParams;
  path: 'naive' | 'rigorous' | 'both';
  seed: number;
  aaSplitActive: boolean;
  aaSplitsRun: number;
  aaNaiveFalsePositives: number;
  aaClusterFalsePositives: number;
  sandboxMode: boolean;
}

export type Action =
  | { type: 'SET_SLICE'; payload: Partial<SliceParams> }
  | { type: 'SET_SHAPE'; payload: Partial<ShapeParams> }
  | { type: 'SET_CLUSTER'; payload: Partial<ClusterParams> }
  | { type: 'SET_TEST'; payload: Partial<TestParams> }
  | { type: 'SET_PRIOR'; payload: Partial<PriorParams> }
  | { type: 'SET_TREND'; payload: Partial<TrendParams> }
  | { type: 'SET_ECONOMICS'; payload: Partial<EconomicsParams> }
  | { type: 'SET_PATH'; payload: 'naive' | 'rigorous' | 'both' }
  | { type: 'SET_SEED'; payload: number }
  | { type: 'SET_AA_ACTIVE'; payload: boolean }
  | { type: 'RESET_AA_STATS' }
  | { type: 'RECORD_AA_RESULT'; payload: { naiveReject: boolean; clusterReject: boolean } }
  | { type: 'SET_AA_RESULT'; payload: { rounds: number; naiveRejects: number; clusterRejects: number } }
  | { type: 'RESET_ALL_DEFAULTS' }
  | { type: 'SET_SANDBOX_MODE'; payload: boolean };

export const INITIAL_STATE: AppState = {
  slice: {
    channel: 'Bing',
    month: '2026-05',
    partnerA: 'Summit Direct Business',
    partnerB: 'Cedar Business Bank',
  },
  shape: {
    n: 5517,
    zeroInflation: 0.786,
    tailShape: 5.2, // skew default calibrated
    trimWhales: false,
  },
  cluster: {
    clicksPerVisit: 1.31,
    icc: 0.215,
  },
  test: {
    trueEffect: 0.0,
    test: 'bootstrap',
    cluster: true,
    nBoot: 1000,
    ciLevel: 0.95,
  },
  prior: {
    source: 'prior-month',
    strength: 1.0,
  },
  trend: {
    regimeBreak: false,
    regimeMagnitude: -1.5,
    dowAmplitude: 0.4,
    recentDays: 7,
  },
  economics: {
    cpc: 1.0,
    groupBy: ['channel', 'platform'],
  },
  path: 'both',
  // Seed 1015 rather than 42. With n=237 and n=522 the arm means genuinely bounce

  // (A ranges 10.5-15.3 across seeds — that variability IS the thin-slice lesson), and

  // seed 42 happened to draw low: A=11.31, B=5.44. 1015 is a representative draw, chosen

  // by sweeping 4,000 seeds for closeness to the calibrated targets on all six statistics

  // at once. It lands ICC and deff exactly, and keeps Welch under 0.05 so the trap fires.

  seed: 1015,
  aaSplitActive: false,
  aaSplitsRun: 0,
  aaNaiveFalsePositives: 0,
  aaClusterFalsePositives: 0,
  sandboxMode: true,
};

export function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_SLICE':
      return { ...state, slice: { ...state.slice, ...action.payload } };
    case 'SET_SHAPE':
      return { ...state, shape: { ...state.shape, ...action.payload } };
    case 'SET_CLUSTER':
      return { ...state, cluster: { ...state.cluster, ...action.payload } };
    case 'SET_TEST':
      return { ...state, test: { ...state.test, ...action.payload } };
    case 'SET_PRIOR':
      return { ...state, prior: { ...state.prior, ...action.payload } };
    case 'SET_TREND':
      return { ...state, trend: { ...state.trend, ...action.payload } };
    case 'SET_ECONOMICS':
      return { ...state, economics: { ...state.economics, ...action.payload } };
    case 'SET_PATH':
      return { ...state, path: action.payload };
    case 'SET_SEED':
      return { ...state, seed: action.payload };
    case 'SET_AA_ACTIVE':
      return { ...state, aaSplitActive: action.payload };
    case 'RESET_AA_STATS':
      return {
        ...state,
        aaSplitsRun: 0,
        aaNaiveFalsePositives: 0,
        aaClusterFalsePositives: 0,
      };
    case 'RECORD_AA_RESULT':
      return {
        ...state,
        aaSplitsRun: state.aaSplitsRun + 1,
        aaNaiveFalsePositives: state.aaNaiveFalsePositives + (action.payload.naiveReject ? 1 : 0),
        aaClusterFalsePositives: state.aaClusterFalsePositives + (action.payload.clusterReject ? 1 : 0),
      };
    // Bulk result from one completed calibration run — avoids 300 sequential dispatches.
    case 'SET_AA_RESULT':
      return {
        ...state,
        aaSplitActive: true,
        aaSplitsRun: action.payload.rounds,
        aaNaiveFalsePositives: action.payload.naiveRejects,
        aaClusterFalsePositives: action.payload.clusterRejects,
      };
    case 'RESET_ALL_DEFAULTS':
      return { ...INITIAL_STATE };
    case 'SET_SANDBOX_MODE':
      return { ...state, sandboxMode: action.payload };
    default:
      return state;
  }
}

/**
 * Checks if current parameters match the canonical reference defaults.
 * Now always returns false because the app is always in sandbox mode.
 */
/**
 * True when every parameter that feeds a statistic still sits at its canonical value, so the
 * page can serve the real measured slice rather than a simulation.
 *
 * Only analysis parameters count. UI-only state (the Stage-0 gut answer, A/A counters,
 * sandbox flag, and the display-only bootstrap settings nBoot / ciLevel, which change the
 * interval's precision but not the underlying data) must NOT drop us out of the default.
 */
export function isStateDefault(state: AppState): boolean {
  const d = INITIAL_STATE;
  return (
    state.slice.channel === d.slice.channel &&
    state.slice.month === d.slice.month &&
    state.slice.partnerA === d.slice.partnerA &&
    state.slice.partnerB === d.slice.partnerB &&
    state.shape.n === d.shape.n &&
    state.shape.zeroInflation === d.shape.zeroInflation &&
    state.shape.tailShape === d.shape.tailShape &&
    state.shape.trimWhales === d.shape.trimWhales &&
    state.cluster.clicksPerVisit === d.cluster.clicksPerVisit &&
    state.cluster.icc === d.cluster.icc &&
    state.test.trueEffect === d.test.trueEffect &&
    state.trend.regimeBreak === d.trend.regimeBreak &&
    state.trend.regimeMagnitude === d.trend.regimeMagnitude &&
    state.trend.dowAmplitude === d.trend.dowAmplitude &&
    state.trend.recentDays === d.trend.recentDays &&
    state.seed === d.seed
  );
}
