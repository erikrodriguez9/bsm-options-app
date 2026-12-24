// Implied volatility: the volatility at which the model's price for one
// option equals a given market price. No DOM, no state.

import { priceCall, pricePut } from './bsm.js';

const MAX_SIGMA = 5; // 500%
const MAX_SPREAD = 0.05; // 5 percentage points

/**
 * Returns { status, sigma } where sigma (a decimal) is only set for 'ok'.
 * The other statuses say why there is no answer:
 *   'expired'     no time left, so volatility has no effect
 *   'below'       under the option's minimum possible value (in `limit`)
 *   'above'       at or over its maximum possible value (in `limit`)
 *   'tooHigh'     would need more than 500% volatility
 *   'insensitive' volatility barely moves the price, so a wide range of
 *                 volatilities fits it equally well
 *
 * Market prices are quoted in cents, so a price is only known to within
 * `tolerance` (half a cent). If that much uncertainty spans more than 5
 * points of volatility, a single number would be misleading.
 */
export function impliedVol({ type, price, S, K, r, T, tolerance = 0.005 }) {
  if (T <= 0) return { status: 'expired' };

  const model = type === 'call' ? priceCall : pricePut;
  const priceAt = (sigma) => model(S, K, r, sigma, T);

  const min = priceAt(0);
  const max = type === 'call' ? S : K * Math.exp(-r * T);
  if (price < min - tolerance) return { status: 'below', limit: min };
  if (price >= max) return { status: 'above', limit: max };
  if (price > priceAt(MAX_SIGMA)) return { status: 'tooHigh' };

  // The price only rises with volatility, so bisection always converges.
  const solve = (target) => {
    let low = 0;
    let high = MAX_SIGMA;
    for (let i = 0; i < 50; i++) {
      const mid = (low + high) / 2;
      if (priceAt(mid) < target) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  };

  if (solve(price + tolerance) - solve(price - tolerance) > MAX_SPREAD) {
    return { status: 'insensitive' };
  }
  return { status: 'ok', sigma: solve(price) };
}
