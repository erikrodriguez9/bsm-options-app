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
