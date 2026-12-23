// Pure maths for Black-Scholes-Merton. No DOM, no state, no side effects.
// Conventions: S spot, K strike, r continuously compounded rate, sigma annual
// volatility (0.20 = 20%), T time to expiry in years.

export const SQRT_2PI = Math.sqrt(2 * Math.PI);

/** Standard normal probability density function. */
export function normPdf(x) {
  return Math.exp(-0.5 * x * x) / SQRT_2PI;
}

/**
 * Standard normal cumulative distribution function, via the Abramowitz &
 * Stegun 7.1.26 rational approximation to erf (max absolute error ~1.5e-7).
 * Good enough for option pricing; avoids pulling in a stats library.
 */
export function normCdf(x) {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x) / Math.SQRT2;

  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const t = 1 / (1 + p * ax);
  const poly = ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t;
  const erf = 1 - poly * Math.exp(-ax * ax);

  return 0.5 * (1 + sign * erf);
}

/**
 * d1 and d2 from the Black-Scholes-Merton formula. No dividends: the
 * carry rate equals the risk-free rate r. Returns NaN-safe only if the
 * caller validates sigma > 0 and T > 0 first; see priceCall/priceOption
 * for how the edge cases (T->0, sigma->0) are handled at the call site.
 */
export function d1(S, K, r, sigma, T) {
  return (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
}

export function d2(S, K, r, sigma, T) {
  return d1(S, K, r, sigma, T) - sigma * Math.sqrt(T);
}

/** European call price under BSM, no dividends. */
export function priceCall(S, K, r, sigma, T) {
  if (T <= 0) return Math.max(S - K, 0);
  if (sigma <= 0) return Math.max(S - K * Math.exp(-r * T), 0);

  const D1 = d1(S, K, r, sigma, T);
  const D2 = d2(S, K, r, sigma, T);
  return S * normCdf(D1) - K * Math.exp(-r * T) * normCdf(D2);
}

/** European put price under BSM, no dividends. */
export function pricePut(S, K, r, sigma, T) {
  if (T <= 0) return Math.max(K - S, 0);
  if (sigma <= 0) return Math.max(K * Math.exp(-r * T) - S, 0);

  const D1 = d1(S, K, r, sigma, T);
  const D2 = d2(S, K, r, sigma, T);
  return K * Math.exp(-r * T) * normCdf(-D2) - S * normCdf(-D1);
}

/**
 * Greeks. Gamma and vega are identical for calls and puts under BSM.
 * Theta and delta differ by option type. All are "raw" units:
 *   - delta: dPrice/dS, unitless (0 to 1 for calls, -1 to 0 for puts)
 *   - gamma: d(delta)/dS, i.e. per $1 move in S
 *   - theta: dPrice/dt, PER YEAR (and negative = T counts down as time
 *     passes). Divide by 365 for the usual "theta per day" convention.
 *   - vega: dPrice/dsigma, PER 1.00 (100 percentage points) of vol.
 *     Divide by 100 for the usual "vega per 1 vol point" convention.
 *
 * At the T->0 or sigma->0 boundary these are degenerate (the payoff has a
 * kink), so each function returns the boundary-consistent value rather
 * than NaN/Infinity; see step 6 for the fuller edge-case treatment.
 */

export function deltaCall(S, K, r, sigma, T) {
  if (T <= 0 || sigma <= 0) return S > K ? 1 : S < K ? 0 : 0.5;
  return normCdf(d1(S, K, r, sigma, T));
}

export function deltaPut(S, K, r, sigma, T) {
  return deltaCall(S, K, r, sigma, T) - 1;
}

export function gamma(S, K, r, sigma, T) {
  if (T <= 0 || sigma <= 0) return 0;
  const D1 = d1(S, K, r, sigma, T);
  return normPdf(D1) / (S * sigma * Math.sqrt(T));
}

export function vega(S, K, r, sigma, T) {
  if (T <= 0 || sigma <= 0) return 0;
  const D1 = d1(S, K, r, sigma, T);
  return S * normPdf(D1) * Math.sqrt(T);
}

export function thetaCall(S, K, r, sigma, T) {
  if (T <= 0 || sigma <= 0) return 0;
  const D1 = d1(S, K, r, sigma, T);
  const D2 = d2(S, K, r, sigma, T);
  const term1 = -(S * normPdf(D1) * sigma) / (2 * Math.sqrt(T));
  const term2 = -r * K * Math.exp(-r * T) * normCdf(D2);
  return term1 + term2;
}

export function thetaPut(S, K, r, sigma, T) {
  if (T <= 0 || sigma <= 0) return 0;
  const D1 = d1(S, K, r, sigma, T);
  const D2 = d2(S, K, r, sigma, T);
  const term1 = -(S * normPdf(D1) * sigma) / (2 * Math.sqrt(T));
  const term2 = r * K * Math.exp(-r * T) * normCdf(-D2);
  return term1 + term2;
}
