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
  userGutAnswer: 'reorder' | 'dont' | null;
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
  | { type: 'SET_GUT_ANSWER'; payload: 'reorder' | 'dont' | null }
  | { type: 'SET_AA_ACTIVE'; payload: boolean }
  | { type: 'RESET_AA_STATS' }
  | { type: 'RECORD_AA_RESULT'; payload: { naiveReject: boolean; clusterReject: boolean } }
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
  seed: 42,
  userGutAnswer: null,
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
    case 'SET_GUT_ANSWER':
      return { ...state, userGutAnswer: action.payload };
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
export function isStateDefault(state: AppState): boolean {
  return false;
}
