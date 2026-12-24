import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stockPriceRange } from '../chart-range.js';
import { priceCall, pricePut, deltaCall, deltaPut, gamma, thetaCall, thetaPut, vega } from '../bsm.js';

const METRICS = [priceCall, pricePut, deltaCall, deltaPut, gamma, thetaCall, thetaPut, vega];

test('range contains S, K and the discounted strike, and every metric is finite at its ends', () => {
  for (const S of [1, 42, 200]) {
    for (const K of [1, 40, 200]) {
      for (const sigma of [0, 0.01, 0.2, 1.5]) {
        for (const r of [-0.05, 0, 0.2]) {
          for (const T of [0, 0.01, 0.5, 5]) {
            const { min, max } = stockPriceRange({ S, K, r, sigma, T });
            const at = JSON.stringify({ S, K, sigma, r, T, min, max });
            assert.ok(min > 0 && min < max, at);
            for (const p of [S, K, K * Math.exp(-r * T)]) {
              assert.ok(p >= min && p <= max, at);
            }
            for (const f of METRICS) {
              for (const s of [min, max]) {
                assert.ok(Number.isFinite(f(s, K, r, sigma, T)), `${f.name} ${at}`);
              }
            }
          }
        }
      }
    }
  }
});

test('range follows the strike and widens with volatility and time', () => {
  const base = { S: 42, K: 40, r: 0.1, sigma: 0.2, T: 0.5 };
  const width = (overrides) => {
    const { min, max } = stockPriceRange({ ...base, ...overrides });
    return max - min;
  };
  assert.ok(stockPriceRange({ ...base, S: 150, K: 150 }).min > stockPriceRange(base).max);
  assert.ok(width({ sigma: 0.3 }) > width({}));
  assert.ok(width({ T: 1 }) > width({}));
});
