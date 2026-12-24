import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STRATEGIES, buildLegs, positionMetric, payoffAtExpiry, payoffSummary,
} from '../position.js';
import { priceCall, pricePut, deltaPut, gamma, vega, thetaCall } from '../bsm.js';

const KEYS = ['price', 'delta', 'gamma', 'theta', 'vega'];
const base = { r: 0.1, sigma: 0.2, T: 0.5 };
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

// Slider limits: S and K $1-200, width 1-40%, sigma 0-150%, r -5% to 20%, T 0-5.
function* grid() {
  for (const S of [1, 42, 200])
    for (const K of [1, 40, 200])
      for (const width of [0.01, 0.1, 0.4])
        for (const sigma of [0, 0.01, 0.2, 1.5])
          for (const r of [-0.05, 0, 0.2])
            for (const T of [0, 0.01, 0.5, 5]) yield { S, K, width, sigma, r, T };
}

test('each strategy builds the expected legs', () => {
  const legs = (s) => buildLegs(s, { K: 40, width: 0.1 }).map((l) => `${l.qty} ${l.type} ${l.strike}`);
  assert.deepEqual(legs('longCall'), ['1 call 40']);
  assert.deepEqual(legs('longPut'), ['1 put 40']);
  assert.deepEqual(legs('bullCall'), ['1 call 36', '-1 call 44']);
  assert.deepEqual(legs('bearPut'), ['1 put 44', '-1 put 36']);
  assert.deepEqual(legs('straddle'), ['1 call 40', '1 put 40']);
  assert.deepEqual(legs('strangle'), ['1 put 36', '1 call 44']);
  assert.deepEqual(legs('butterfly'), ['1 call 36', '-2 call 40', '1 call 44']);
  assert.deepEqual(legs('ironCondor'), ['1 put 32', '-1 put 36', '-1 call 44', '1 call 48']);
});

test('a single option matches bsm.js, in display units', () => {
  const { r, sigma, T } = base;
  const at = (key, strategy) => positionMetric(key, 42, buildLegs(strategy, { K: 40, width: 0.1 }), base);
  assert.equal(at('price', 'longCall'), priceCall(42, 40, r, sigma, T));
  assert.equal(at('price', 'longPut'), pricePut(42, 40, r, sigma, T));
  assert.equal(at('delta', 'longPut'), deltaPut(42, 40, r, sigma, T));
  assert.equal(at('gamma', 'longCall'), gamma(42, 40, r, sigma, T));
  assert.equal(at('theta', 'longCall'), thetaCall(42, 40, r, sigma, T) / 365);
  assert.equal(at('vega', 'longCall'), vega(42, 40, r, sigma, T) / 100);
});

test('strikes stay positive and every metric is finite across the slider limits', () => {
  for (const g of grid()) {
    for (const strategy of Object.keys(STRATEGIES)) {
      const legs = buildLegs(strategy, g);
      assert.ok(legs.every((l) => l.strike > 0), `${strategy} ${JSON.stringify(g)}`);
      for (const key of KEYS) {
        assert.ok(Number.isFinite(positionMetric(key, g.S, legs, g)), `${strategy} ${key} ${JSON.stringify(g)}`);
      }
    }
  }
});

test('position prices stay inside their no-arbitrage bounds', () => {
  for (const g of grid()) {
    const { S, K, width, r, T } = g;
    const eps = 1e-4; // normCdf is accurate to ~1.5e-7, scaled by S and K
    const disc = Math.exp(-r * T);
    const gap = 2 * K * width * disc;
    const price = (s) => positionMetric('price', S, buildLegs(s, g), g);
    const within = (v, lo, hi, name) =>
      assert.ok(v >= lo - eps && v <= hi + eps, `${name} ${v} not in [${lo}, ${hi}] ${JSON.stringify(g)}`);
    within(price('bullCall'), 0, gap, 'bull call');
    within(price('bearPut'), 0, gap, 'bear put');
    within(price('butterfly'), 0, gap / 2, 'butterfly');
    within(price('ironCondor'), -gap / 2, 0, 'iron condor');
    // Put-call parity: the same butterfly built from puts is worth the same.
    const puts = buildLegs('butterfly', g).map((leg) => ({ ...leg, type: 'put' }));
    close(price('butterfly'), positionMetric('price', S, puts, g), eps);
    close(price('straddle'), price('longCall') + price('longPut'));
  }
});

const summaryAt = (strategy, params) => {
  const legs = buildLegs(strategy, params);
  const cost = positionMetric('price', params.S, legs, params);
  return { legs, cost, ...payoffSummary(legs, cost) };
};

test('bull call spread worked example', () => {
  const g = { S: 42, K: 40, width: 0.09, ...base };
  const { legs, cost, maxProfit, maxLoss, breakevens } = summaryAt('bullCall', g);
  assert.equal(cost.toFixed(2), '4.96');
  assert.equal(maxProfit.toFixed(2), '2.24');
  assert.equal(maxLoss.toFixed(2), '4.96');
  assert.deepEqual(breakevens.map((b) => b.toFixed(2)), ['41.36']);
  assert.equal(positionMetric('delta', 42, legs, g).toFixed(3), '0.361');
  assert.equal(positionMetric('gamma', 42, legs, g).toFixed(4), '-0.0424');
});

test('payoff summary for each strategy at a hand-picked cost', () => {
  const at = (s, cost) => payoffSummary(buildLegs(s, { K: 40, width: 0.1 }), cost);
  assert.deepEqual(at('longCall', 5), { maxProfit: Infinity, maxLoss: 5, breakevens: [45] });
  assert.deepEqual(at('longPut', 5), { maxProfit: 35, maxLoss: 5, breakevens: [35] });
  assert.deepEqual(at('bullCall', 5), { maxProfit: 3, maxLoss: 5, breakevens: [41] });
  assert.deepEqual(at('bearPut', 2), { maxProfit: 6, maxLoss: 2, breakevens: [42] });
  assert.deepEqual(at('straddle', 6), { maxProfit: Infinity, maxLoss: 6, breakevens: [34, 46] });
  assert.deepEqual(at('strangle', 3), { maxProfit: Infinity, maxLoss: 3, breakevens: [33, 47] });
  assert.deepEqual(at('butterfly', 1), { maxProfit: 3, maxLoss: 1, breakevens: [37, 43] });
  assert.deepEqual(at('ironCondor', -1), { maxProfit: 1, maxLoss: 3, breakevens: [35, 45] });
  // Not in the menu, but a sold call has no limit on its loss.
  assert.deepEqual(payoffSummary([{ type: 'call', qty: -1, strike: 40 }], -5), {
    maxProfit: 5, maxLoss: Infinity, breakevens: [45],
  });
  // Free position: zero below the strike, profit above it.
  assert.deepEqual(at('longCall', 0).breakevens, [40]);
  // Costs more than it can ever pay.
  assert.deepEqual(at('bullCall', 9).breakevens, []);
});

test('payoff summary agrees with a dense price sweep across the slider limits', () => {
  for (const g of grid()) {
    for (const strategy of Object.keys(STRATEGIES)) {
      const { legs, cost, maxProfit, maxLoss, breakevens } = summaryAt(strategy, g);
      const at = `${strategy} ${JSON.stringify(g)}`;
      for (const b of breakevens) {
        assert.ok(Number.isFinite(b) && b > 0, at);
        assert.ok(Math.abs(payoffAtExpiry(b, legs) - cost) < 1e-3, `breakeven ${b} ${at}`);
      }
      for (let i = 0; i <= 100; i++) {
        const net = payoffAtExpiry((g.K * 3 * i) / 100, legs) - cost;
        assert.ok(net <= maxProfit + 1e-9 && net >= -maxLoss - 1e-9, at);
      }
    }
  }
});
