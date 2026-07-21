/**
 * Seedable random number generator and distribution helpers.
 * Ensures strict determinism throughout the application.
 */

export function createRng(seed: number) {
  let state = seed;
  
  // mulberry32 generator
  const next = () => {
    let t = (state += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Box-Muller transform for normal distribution
  const nextNormal = (mean = 0, stdDev = 1) => {
    const u1 = next() || 0.0001; // Avoid exact zero
    const u2 = next() || 0.0001;
    const randStdNormal = Math.sqrt(-2.0 * Math.log(u1)) * Math.sin(2.0 * Math.PI * u2);
    return mean + stdDev * randStdNormal;
  };

  // Exponential distribution (useful for simulating heavily skewed values)
  const nextExponential = (lambda = 1) => {
    const u = next() || 0.0001;
    return -Math.log(u) / lambda;
  };

  // Lognormal distribution
  const nextLognormal = (mu = 0, sigma = 1) => {
    return Math.exp(nextNormal(mu, sigma));
  };

  return {
    next,
    nextNormal,
    nextExponential,
    nextLognormal,
  };
}
