// Option positions made of one or more legs, valued with bsm.js.
// No DOM, no state. All values are per share.

import {
  priceCall, pricePut, deltaCall, deltaPut, gamma, vega, thetaCall, thetaPut,
} from './bsm.js';

/**
 * Preset strategies. `legs` takes the center strike K and the distance w
 * (in dollars) between strikes. Negative qty means the option is sold.
 */
export const STRATEGIES = {
  longCall: {
    name: 'Long call',
    usesWidth: false,
    legs: (K) => [{ type: 'call', qty: 1, strike: K }],
  },
  longPut: {
    name: 'Long put',
    usesWidth: false,
    legs: (K) => [{ type: 'put', qty: 1, strike: K }],
  },
  bullCall: {
    name: 'Bull call spread',
    usesWidth: true,
    legs: (K, w) => [
      { type: 'call', qty: 1, strike: K - w },
      { type: 'call', qty: -1, strike: K + w },
    ],
  },
  bearPut: {
    name: 'Bear put spread',
    usesWidth: true,
    legs: (K, w) => [
      { type: 'put', qty: 1, strike: K + w },
      { type: 'put', qty: -1, strike: K - w },
    ],
  },
  straddle: {
    name: 'Straddle',
    usesWidth: false,
    legs: (K) => [
      { type: 'call', qty: 1, strike: K },
      { type: 'put', qty: 1, strike: K },
    ],
  },
  strangle: {
    name: 'Strangle',
    usesWidth: true,
    legs: (K, w) => [
      { type: 'put', qty: 1, strike: K - w },
      { type: 'call', qty: 1, strike: K + w },
    ],
  },
  butterfly: {
    name: 'Butterfly',
    usesWidth: true,
    // Built from calls; the same strikes in puts are worth the same by
    // put-call parity.
    legs: (K, w) => [
      { type: 'call', qty: 1, strike: K - w },
      { type: 'call', qty: -2, strike: K },
      { type: 'call', qty: 1, strike: K + w },
    ],
  },
  ironCondor: {
    name: 'Iron condor',
    usesWidth: true,
    legs: (K, w) => [
      { type: 'put', qty: 1, strike: K - 2 * w },
      { type: 'put', qty: -1, strike: K - w },
      { type: 'call', qty: -1, strike: K + w },
      { type: 'call', qty: 1, strike: K + 2 * w },
    ],
  },
};

/**
 * `width` is a fraction of the strike (0.10 = 10%), not dollars, so the
 * lowest strike (K - 2w) stays above zero for any width under 0.5.
 */
export function buildLegs(strategy, { K, width }) {
  return STRATEGIES[strategy].legs(K, K * width);
}

/** One option's metric in display units: theta per day, vega per 1% vol. */
function optionMetric(key, type, S, K, { r, sigma, T }) {
  const isCall = type === 'call';
  switch (key) {
    case 'price':
      return (isCall ? priceCall : pricePut)(S, K, r, sigma, T);
    case 'delta':
      return (isCall ? deltaCall : deltaPut)(S, K, r, sigma, T);
    case 'gamma':
      return gamma(S, K, r, sigma, T);
    case 'theta':
      return (isCall ? thetaCall : thetaPut)(S, K, r, sigma, T) / 365;
    case 'vega':
      return vega(S, K, r, sigma, T) / 100;
    default:
      throw new Error(`unknown metric: ${key}`);
  }
}

/** Whole-position value of `key` ('price'|'delta'|'gamma'|'theta'|'vega') at S. */
export function positionMetric(key, S, legs, params) {
  return legs.reduce(
    (sum, { type, qty, strike }) => sum + qty * optionMetric(key, type, S, strike, params),
    0,
  );
}

/** Gross value at expiry (what the legs pay out, before the cost to open). */
export function payoffAtExpiry(S, legs) {
  return legs.reduce((sum, { type, qty, strike }) => {
    const value = type === 'call' ? S - strike : strike - S;
    return sum + qty * Math.max(value, 0);
  }, 0);
}

// Net results below this, per option and per dollar of strike, count as zero.
// It is just above normCdf's approximation error (~1.5e-7), which would
// otherwise create or hide breakevens on the flat parts of a payoff.
const ZERO_TOLERANCE = 3e-7;

/**
 * Maximum profit, maximum loss (as a positive number) and breakevens at
 * expiry, given the net cost (negative = credit). Ignores interest on the
 * premium. Exact rather than sampled: the payoff is straight between
 * strikes, so only S = 0, the strikes and the final slope matter.
 * Unlimited results are Infinity. Where the net result is exactly zero over
 * a stretch, its ends are the breakevens.
 */
export function payoffSummary(legs, cost) {
  const strikes = [...new Set(legs.map((leg) => leg.strike))].sort((a, b) => a - b);
  const points = [0, ...strikes];
  const nets = points.map((S) => payoffAtExpiry(S, legs) - cost);
  // Above the last strike only the calls still change.
  const tailSlope = legs.reduce((sum, { type, qty }) => sum + (type === 'call' ? qty : 0), 0);

  const contracts = legs.reduce((sum, { qty }) => sum + Math.abs(qty), 0);
  const zero = ZERO_TOLERANCE * contracts * Math.max(...strikes);
  const signs = nets.map((net) => (Math.abs(net) < zero ? 0 : Math.sign(net)));
  const last = points.length - 1;
  const breakevens = [];
  for (let i = 0; i <= last; i++) {
    const after = i < last ? signs[i + 1] : signs[last] || Math.sign(tailSlope);
    if (i > 0 && signs[i] === 0 && (signs[i - 1] !== 0 || after !== 0)) breakevens.push(points[i]);
    if (i < last && signs[i] * signs[i + 1] < 0) {
      const t = nets[i] / (nets[i] - nets[i + 1]);
      breakevens.push(points[i] + t * (points[i + 1] - points[i]));
    }
  }
  if (signs[last] * tailSlope < 0) breakevens.push(points[last] - nets[last] / tailSlope);

  return {
    maxProfit: tailSlope > 0 ? Infinity : Math.max(...nets),
    maxLoss: tailSlope < 0 ? Infinity : -Math.min(...nets),
    breakevens,
  };
}
